// ============================================================================
// AUTHENTICATION ROUTES - SUPABASE VERSION
// ============================================================================
// Handles user registration, login, and profile updates
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const rateLimit = require('express-rate-limit');

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase, toSnakeCase, transformNotifications } = require('./utils/caseTransform');
const { protect, getRequiredEnv } = require('./utils/authMiddleware');

// Import Cloudinary config
const { storage } = require('./utils/cloudinary');

// Import notification and email utilities
const { notifyAllWithRole } = require('./utils/notifications');
const { sendWelcomeEmail } = require('./utils/emailService');

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again later.' }
});

// Configure multer for file uploads
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB max
  },
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf'
    ];
    
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  }
});

// Safe upload handler that catches errors
const handleUpload = (req, res, next) => {
  upload.fields([
    { name: 'profilePhoto', maxCount: 1 },
    { name: 'internshipLetter', maxCount: 1 }
  ])(req, res, (err) => {
    if (err) {
      console.error('Upload middleware error (non-fatal):', err.message);
      req.files = {};
      next();
    } else {
      next();
    }
  });
};

// ============================================================================
// POST /api/auth/register - Student registration
// ============================================================================
router.post('/register', authLimiter, handleUpload, async (req, res) => {
  try {
    console.log('Registration started for email:', req.body.email);
    
    // Extract registration fields
    const { 
      fullName, 
      email, 
      password,
      universityName = '',
      studentIdNumber = '',
      departmentPreference = '',
      phoneNumber = '',
      collegeName = ''
    } = req.body;
    
    // IMPORTANT: Map university_name to college_name if it matches a managed college
    // The frontend form only has "University Name" field, but we need college_name
    // for the dual-gate college manager approval workflow
    let effectiveCollegeName = collegeName; // Start with explicit collegeName if provided
    
    if (!effectiveCollegeName && universityName) {
      // Check if university_name matches a managed college
      const managedColleges = ['Hawassa Polytechnic College', 'Selam College'];
      if (managedColleges.includes(universityName.trim())) {
        effectiveCollegeName = universityName.trim();
        console.log(`Mapped university_name "${universityName}" to college_name for managed college workflow`);
      }
    }
    
    // Validate required fields
    if (!fullName || !email || !password) {
      console.warn('Registration validation failed: missing required fields');
      return res.status(400).json({ 
        message: "full name, email and password are required" 
      });
    }
    
    // Normalize email
    const normalizedEmail = email.toLowerCase().trim();
    
    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .single();
    
    if (existingUser) {
      console.warn('Registration failed: email already exists:', normalizedEmail);
      return res.status(400).json({ 
        message: "email address is already registered" 
      });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Step 1: Create Supabase Auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password: password,
      email_confirm: true,  // Auto-confirm email
      user_metadata: {
        full_name: fullName,
        role: 'student'
      }
    });
    
    if (authError) {
      console.error('Supabase auth creation failed:', authError);
      return res.status(500).json({ message: "registration failed" });
    }
    
    const userId = authData.user.id;
    
    // Step 2: Update password hash in auth.users using our SQL function
    const { error: pwdError } = await supabase.rpc('update_auth_password', {
      user_id: userId,
      bcrypt_hash: hashedPassword
    });
    
    if (pwdError) {
      console.error('Password hash update failed:', pwdError);
    }
    
    // Step 3: Insert into public.users table
    // Use auth.admin.createUser which properly bypasses RLS
    // Update the auth user's app_metadata to include our custom fields
    const { error: metadataError } = await supabase.auth.admin.updateUserById(userId, {
      app_metadata: {
        college_name: effectiveCollegeName
      }
    });
    
    if (metadataError) {
      console.error('Metadata update failed (non-fatal):', metadataError);
    }
    
    // Now insert into public.users using direct SQL via RPC to bypass RLS
    const { error: userInsertError } = await supabase.rpc('insert_user_registration', {
      p_id: userId,
      p_full_name: fullName,
      p_email: normalizedEmail,
      p_password_hash: hashedPassword,
      p_college_name: effectiveCollegeName
    });
    
    if (userInsertError) {
      console.error('User insert failed:', userInsertError);
      // Cleanup: delete auth user
      await supabase.auth.admin.deleteUser(userId);
      return res.status(500).json({ message: "registration failed" });
    }
    
    // Step 4: Process file uploads
    let profilePhotoUrl = '';
    let internshipLetterUrl = '';
    
    try {
      const buildUrl = (fieldName, files) => {
        if (!files[fieldName] || !files[fieldName][0] || !files[fieldName][0].path) {
          return '';
        }
        
        let url = files[fieldName][0].path;
        
        // Remove signed token parameters
        if (url.includes('?')) {
          url = url.split('?')[0];
        }
        
        // Fix resource type for images
        if (fieldName === 'profilePhoto' && url.includes('/upload/')) {
          url = url.replace('/upload/', '/upload/f_auto,q_auto/');
        }
        
        return url;
      };
      
      const uploadedFiles = req.files || {};
      profilePhotoUrl = buildUrl('profilePhoto', uploadedFiles);
      internshipLetterUrl = buildUrl('internshipLetter', uploadedFiles);
      
    } catch (fileErr) {
      console.error('File processing error (non-fatal):', fileErr.message);
    }
    
    // Step 5: Create student profile
    const { data: studentData, error: studentError } = await supabase
      .from('students')
      .insert({
        user_id: userId,
        university_name: universityName,
        student_id_number: studentIdNumber,
        department_preference: departmentPreference,
        phone_number: phoneNumber,
        profile_photo: profilePhotoUrl,
        internship_letter: internshipLetterUrl,
        status: 'pending',
        college_name: effectiveCollegeName // Use mapped college name
      })
      .select('id')
      .single();
    
    if (studentError) {
      console.error('Student insert failed:', studentError);
      // Cleanup: delete user and auth
      await supabase.from('users').delete().eq('id', userId);
      await supabase.auth.admin.deleteUser(userId);
      return res.status(500).json({ message: "registration failed" });
    }
    
    const studentId = studentData.id;
    
    // Step 6: AUTO-LINK to college manager if effectiveCollegeName exists
    if (effectiveCollegeName) {
      console.log('Attempting to link student to college manager for college:', effectiveCollegeName);
      
      const { data: collegeManager } = await supabase
        .from('users')
        .select('id, email, full_name')
        .eq('role', 'college_manager')
        .eq('college_name', effectiveCollegeName)
        .single();
      
      if (collegeManager) {
        await supabase
          .from('students')
          .update({ college_manager_id: collegeManager.id })
          .eq('id', studentId);
        
        console.log('Student successfully linked to college manager:', collegeManager.email);
        
        // Notify the college manager about the new student registration
        try {
          const { createNotification } = require('./utils/notifications');
          await createNotification(
            collegeManager.id,
            'New Student Registration',
            `Student ${fullName} from ${effectiveCollegeName} has registered and submitted an internship application.`,
            `/college-manager/students`,
            'application'
          );
          console.log('College manager notification sent successfully');
        } catch (notifErr) {
          console.error('Failed to send college manager notification (non-fatal):', notifErr.message);
        }
      } else {
        console.log('No college manager found for college:', effectiveCollegeName);
      }
    }
    
    // Step 7: Notify all HR users (non-fatal)
    try {
      await notifyAllWithRole(
        'hr',
        'New Trainee Registration',
        `Trainee ${fullName} has registered and submitted an internship application.`,
        `/hr/applications/${studentId}`,
        'application'
      );
      console.log('HR notification sent successfully');
    } catch (notifErr) {
      console.error('Failed to send notification (non-fatal):', notifErr.message);
    }
    
    // Step 8: Send welcome email (non-fatal)
    try {
      const emailSent = await sendWelcomeEmail(normalizedEmail, fullName);
      if (emailSent) {
        console.log('Welcome email sent successfully to:', normalizedEmail);
      }
    } catch (emailErr) {
      console.error('Failed to send welcome email (non-fatal):', emailErr.message);
    }
    
    console.log('Registration completed successfully for:', normalizedEmail);
    
    // Return response matching MongoDB format exactly
    res.status(201).json({
      message: "registration successful please wait for HR approval",
      studentId: studentId
    });
    
  } catch (err) {
    console.error('=== REGISTRATION FATAL ERROR ===');
    console.error('[Register] Full error:', err);
    console.error('[Register] Error message:', err.message);
    console.error('[Register] Error name:', err.name);
    console.error('[Register] Error code:', err.code);
    console.error('[Register] Error details:', err.details);
    console.error('[Register] Stack trace:', err.stack);
    console.error('[Register] Full error JSON:', JSON.stringify(err, null, 2));
    console.error('=== END REGISTRATION ERROR ===');
    res.status(500).json({ message: "something went wrong" });
  }
});

// ============================================================================
// POST /api/auth/login - User login
// ============================================================================
router.post('/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Validate inputs
    if (!email || !password) {
      console.warn('Login failed: missing email or password');
      return res.status(400).json({ message: "email and password are required" });
    }
    
    // Normalize email
    const normalizedEmail = email.toLowerCase().trim();
    
    // Step 1: Authenticate with Supabase
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: password
    });
    
    if (authError) {
      console.warn('Login failed for:', normalizedEmail, '-', authError.message);
      return res.status(401).json({ message: "invalid email or password" });
    }
    
    // Step 2: Get user details from public.users table
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', authData.user.id)
      .single();
    
    if (userError || !userData) {
      console.error('User lookup failed:', userError);
      return res.status(401).json({ message: "invalid email or password" });
    }
    
    // Step 3: Check if account is banned
    if (userData.is_banned) {
      console.warn('Banned user attempted login:', normalizedEmail);
      return res.status(403).json({
        message: "Your account has been banned. Please contact HR for more information.",
        banned: true,
        bannedAt: userData.banned_at,
        banReason: userData.ban_reason
      });
    }
    
    // Step 4: Generate OUR JWT token (not Supabase's)
    const authenticationToken = jwt.sign(
      {
        userId: userData.id,
        role: userData.role
      },
      getRequiredEnv('JWT_SECRET'),
      { expiresIn: '7d' }
    );
    
    // Step 5: Return response matching MongoDB format exactly
    res.status(200).json({
      message: "login successful",
      token: authenticationToken,  // Our JWT, not Supabase's
      role: userData.role,
      userId: userData.id,
      fullName: userData.full_name,
      email: userData.email,
      profilePhoto: userData.profile_photo || "",
      photoLocked: userData.photo_locked || false,
      notifications: transformNotifications(userData),
      createdAt: userData.created_at
    });
    
  } catch (err) {
    console.error('Login authentication failed:', err);
    res.status(500).json({ message: "something went wrong" });
  }
});

// ============================================================================
// PUT /api/auth/settings - Update user profile
// ============================================================================
router.put('/settings', protect, upload.any(), async (req, res) => {
  try {
    const userId = req.user.userId;
    const { email, password, fullName } = req.body;
    
    // Get current user
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (fetchError || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const updates = {};
    
    // Update email if changing
    if (email && email !== user.email) {
      const normalizedEmail = email.toLowerCase().trim();
      
      // Check uniqueness
      const { data: existing } = await supabase
        .from('users')
        .select('id')
        .eq('email', normalizedEmail)
        .neq('id', userId)
        .single();
      
      if (existing) {
        return res.status(400).json({ message: 'This email is already in use' });
      }
      
      updates.email = normalizedEmail;
      
      // Update in auth.users too
      await supabase.auth.admin.updateUserById(userId, { email: normalizedEmail });
    }
    
    // Update password if provided
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.password_hash = hashedPassword;
      
      // Update in auth.users too
      await supabase.rpc('update_auth_password', {
        user_id: userId,
        bcrypt_hash: hashedPassword
      });
    }
    
    // Update full name if provided
    if (fullName) {
      updates.full_name = fullName;
    }
    
    // Process profile photo upload
    if (req.files && req.files.length > 0) {
      const photoFile = req.files.find(f => f.fieldname === 'profilePhoto');
      if (photoFile && photoFile.path) {
        let url = photoFile.path;
        if (url.includes('?')) {
          url = url.split('?')[0];
        }
        updates.profile_photo = url;
      }
    }
    
    // Apply updates
    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await supabase
        .from('users')
        .update(updates)
        .eq('id', userId);
      
      if (updateError) {
        console.error('User update failed:', updateError);
        return res.status(500).json({ message: 'Failed to update profile' });
      }
    }
    
    // Fetch updated user
    const { data: updatedUser } = await supabase
      .from('users')
      .select('id, email, full_name, role, profile_photo')
      .eq('id', userId)
      .single();
    
    // Return response matching MongoDB format
    res.status(200).json({
      message: "Profile updated successfully",
      user: {
        userId: updatedUser.id,
        email: updatedUser.email,
        fullName: updatedUser.full_name,
        role: updatedUser.role,
        profilePhoto: updatedUser.profile_photo || ""
      }
    });
    
  } catch (err) {
    console.error('Settings update error:', err);
    console.error('Settings update error stack:', err?.stack || 'No stack trace');
    console.error('Settings update error message:', err?.message || 'No error message');
    res.status(500).json({ message: err?.message || "something went wrong" });
  }
});

module.exports = router;
