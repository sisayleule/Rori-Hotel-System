// ============================================================================
// USERS ROUTES - SUPABASE VERSION
// ============================================================================
// Handles user profile management, settings, photo lock, and HR user management
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const multer = require('multer');

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');
const { storage } = require('../../rori-hotel/server/config/cloudinary');
const { createNotification } = require('./utils/notifications');

// Configure multer for Cloudinary uploads
const upload = multer({ storage: storage });

// ============================================================================
// PUT /api/users/profile - Update user profile with photo lock enforcement
// ============================================================================
router.put('/profile', protect, upload.single('profilePhoto'), async (req, res) => {
  try {
    const { fullName } = req.body;
    const userId = req.user.userId;
    
    // Get user document
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Build update object
    const updates = {};
    
    // Handle profile photo upload
    if (req.file) {
      // PHOTO LOCK ENFORCEMENT
      if (user.photo_locked === true) {
        return res.status(403).json({
          message: 'Your profile photo is locked. Please unlock it in Settings before changing your photo.'
        });
      }
      
      // Photo is unlocked, allow the change
      updates.profile_photo = req.file.path;
      updates.photo_locked = true; // Lock immediately after upload
      console.log('[Profile Update] Photo uploaded and locked for user:', userId);
    }
    
    // Update fullName if provided
    if (fullName) {
      updates.full_name = fullName;
      console.log('[Profile Update] Full name updated for user:', userId);
    }
    
    // Only update if there are changes
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No changes provided' });
    }
    
    // Update user in Supabase
    const { data: updatedUser, error: updateError } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();
    
    if (updateError) {
      console.error('[Profile Update] Error:', updateError);
      return res.status(500).json({ message: 'Server error updating profile' });
    }
    
    // Return success with camelCase response
    const userCamel = toCamelCase(updatedUser);
    return res.status(200).json({
      message: 'Profile updated successfully',
      user: {
        _id: userCamel.id,
        fullName: userCamel.fullName,
        email: userCamel.email,
        role: userCamel.role,
        profilePhoto: userCamel.profilePhoto,
        photoLocked: userCamel.photoLocked,
        createdAt: userCamel.createdAt
      }
    });
    
  } catch (error) {
    console.error('[Profile Update] Error:', error.message);
    return res.status(500).json({ message: 'Server error updating profile' });
  }
});

// ============================================================================
// PUT /api/users/email - Update user email with uniqueness validation
// ============================================================================
router.put('/email', protect, async (req, res) => {
  try {
    const { newEmail } = req.body;
    const userId = req.user.userId;
    
    // Validate newEmail is provided
    if (!newEmail || newEmail.trim() === '') {
      return res.status(400).json({ message: 'New email address is required' });
    }
    
    // Get current user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Check if new email is same as current
    const normalizedNewEmail = newEmail.toLowerCase().trim();
    if (normalizedNewEmail === user.email.toLowerCase()) {
      return res.status(400).json({ message: 'New email is the same as current email' });
    }
    
    // Check if new email already exists
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('id')
      .eq('email', normalizedNewEmail)
      .single();
    
    if (existingUser) {
      return res.status(400).json({ message: 'This email is already in use by another account' });
    }
    
    // Update email
    const { data: updatedUser, error: updateError } = await supabase
      .from('users')
      .update({ email: normalizedNewEmail })
      .eq('id', userId)
      .select()
      .single();
    
    if (updateError) {
      console.error('[Email Update] Error:', updateError);
      return res.status(500).json({ message: 'Server error updating email' });
    }
    
    console.log('[Email Update] Email changed for user:', userId, 'to', normalizedNewEmail);
    
    const userCamel = toCamelCase(updatedUser);
    return res.status(200).json({
      message: 'Email updated successfully',
      user: {
        _id: userCamel.id,
        fullName: userCamel.fullName,
        email: userCamel.email,
        role: userCamel.role,
        profilePhoto: userCamel.profilePhoto
      }
    });
    
  } catch (error) {
    console.error('[Email Update] Error:', error.message);
    return res.status(500).json({ message: 'Server error updating email' });
  }
});

// ============================================================================
// PUT /api/users/password - Update password with verification
// ============================================================================
router.put('/password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.userId;
    
    // Validate both passwords provided
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    
    // Validate new password length
    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters long' });
    }
    
    // Get user with password
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, password_hash')
      .eq('id', userId)
      .single();
    
    if (userError || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    
    // Hash new password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    
    // Update password in Supabase
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: hashedPassword })
      .eq('id', userId);
    
    if (updateError) {
      console.error('[Password Update] Error:', updateError);
      return res.status(500).json({ message: 'Server error updating password' });
    }
    
    console.log('[Password Update] Password changed for user:', userId);
    return res.status(200).json({ message: 'Password updated successfully' });
    
  } catch (error) {
    console.error('[Password Update] Error:', error.message);
    return res.status(500).json({ message: 'Server error updating password' });
  }
});

// ============================================================================
// PUT /api/users/notifications - Update notification preferences
// ============================================================================
router.put('/notifications', protect, async (req, res) => {
  try {
    const { emailNotifications, messageAlerts, applicationAlerts, newApplicationAlerts, scoreAlerts } = req.body;
    const userId = req.user.userId;
    
    // Get current user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('notifications')
      .eq('id', userId)
      .single();
    
    if (userError || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Build updated notifications object
    const currentNotifications = user.notifications || {};
    const updatedNotifications = {
      emailNotifications: emailNotifications !== undefined ? emailNotifications : currentNotifications.emailNotifications,
      messageAlerts: messageAlerts !== undefined ? messageAlerts : currentNotifications.messageAlerts,
      applicationAlerts: applicationAlerts !== undefined ? applicationAlerts : currentNotifications.applicationAlerts,
      newApplicationAlerts: newApplicationAlerts !== undefined ? newApplicationAlerts : currentNotifications.newApplicationAlerts,
      scoreAlerts: scoreAlerts !== undefined ? scoreAlerts : currentNotifications.scoreAlerts
    };
    
    // Update in Supabase
    const { error: updateError } = await supabase
      .from('users')
      .update({ notifications: updatedNotifications })
      .eq('id', userId);
    
    if (updateError) {
      console.error('[Notifications Update] Error:', updateError);
      return res.status(500).json({ message: 'Server error updating notifications' });
    }
    
    console.log('[Notifications Update] Preferences updated for user:', userId);
    return res.status(200).json({
      message: 'Notification preferences updated successfully',
      notifications: updatedNotifications
    });
    
  } catch (error) {
    console.error('[Notifications Update] Error:', error.message);
    return res.status(500).json({ message: 'Server error updating notifications' });
  }
});

// ============================================================================
// POST /api/users/delete-request - Submit account deletion request
// ============================================================================
router.post('/delete-request', protect, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get requesting user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Find HR user to notify
    const { data: hrUser, error: hrError } = await supabase
      .from('users')
      .select('id')
      .eq('role', 'hr')
      .limit(1)
      .single();
    
    if (hrUser) {
      // Create notification for HR
      await createNotification(
        hrUser.id,
        'Account Deletion Request',
        `User ${user.full_name} (${user.email}) with role ${user.role} has requested account deletion.`,
        '/hr/settings',
        'deletion'
      );
      console.log('[Delete Request] Notification sent to HR for user:', userId);
    }
    
    console.log('[Delete Request] Deletion request submitted by user:', userId);
    return res.status(200).json({
      message: 'Deletion request submitted successfully. HR has been notified.'
    });
    
  } catch (error) {
    console.error('[Delete Request] Error:', error.message);
    return res.status(500).json({ message: 'Server error submitting deletion request' });
  }
});

// ============================================================================
// PUT /api/users/unlock-photo - Unlock profile photo
// ============================================================================
router.put('/unlock-photo', protect, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('photo_locked')
      .eq('id', userId)
      .single();
    
    if (userError || !user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Check if already unlocked
    if (user.photo_locked === false) {
      return res.status(400).json({ message: 'Photo is already unlocked' });
    }
    
    // Unlock photo
    const { data: updatedUser, error: updateError } = await supabase
      .from('users')
      .update({ photo_locked: false })
      .eq('id', userId)
      .select()
      .single();
    
    if (updateError) {
      console.error('[Photo Unlock] Error:', updateError);
      return res.status(500).json({ message: 'Server error unlocking photo' });
    }
    
    console.log('[Photo Unlock] Photo unlocked for user:', userId);
    
    const userCamel = toCamelCase(updatedUser);
    return res.status(200).json({
      message: 'Photo unlocked successfully',
      user: {
        _id: userCamel.id,
        fullName: userCamel.fullName,
        email: userCamel.email,
        role: userCamel.role,
        profilePhoto: userCamel.profilePhoto,
        photoLocked: userCamel.photoLocked
      }
    });
    
  } catch (error) {
    console.error('[Photo Unlock] Error:', error.message);
    return res.status(500).json({ message: 'Server error unlocking photo' });
  }
});

// ============================================================================
// HR-ONLY ROUTES FOR USER MANAGEMENT
// ============================================================================

// ============================================================================
// POST /api/users/ban/:userId - Ban a user (HR only)
// ============================================================================
router.post('/ban/:userId', protect, requireRole('hr'), async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;
    const hrId = req.user.userId;
    
    // Validate reason
    if (!reason || reason.trim() === '') {
      return res.status(400).json({ message: 'Ban reason is required' });
    }
    
    // Get user to ban
    const { data: userToBan, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError || !userToBan) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Prevent self-ban
    if (userToBan.id === hrId) {
      return res.status(400).json({ message: 'You cannot ban yourself' });
    }
    
    // Prevent banning other HR users
    if (userToBan.role === 'hr') {
      return res.status(403).json({ message: 'You cannot ban other HR users' });
    }
    
    // Check if already banned
    if (userToBan.is_banned) {
      return res.status(400).json({ message: 'User is already banned' });
    }
    
    // Ban the user
    const { data: bannedUser, error: banError } = await supabase
      .from('users')
      .update({
        is_banned: true,
        banned_at: new Date().toISOString(),
        banned_by: hrId,
        ban_reason: reason.trim()
      })
      .eq('id', userId)
      .select()
      .single();
    
    if (banError) {
      console.error('[User Ban] Error:', banError);
      return res.status(500).json({ message: 'Server error banning user' });
    }
    
    // Send notification to banned user
    await createNotification(
      userToBan.id,
      'Account Banned',
      `Your account has been banned. Reason: ${reason}`,
      null,
      'ban'
    );
    
    console.log(`[User Ban] User ${userToBan.email} banned by HR ${hrId}. Reason: ${reason}`);
    
    const userCamel = toCamelCase(bannedUser);
    return res.status(200).json({
      message: 'User banned successfully',
      user: {
        _id: userCamel.id,
        fullName: userCamel.fullName,
        email: userCamel.email,
        role: userCamel.role,
        isBanned: userCamel.isBanned,
        bannedAt: userCamel.bannedAt,
        banReason: userCamel.banReason
      }
    });
    
  } catch (error) {
    console.error('[User Ban] Error:', error.message);
    return res.status(500).json({ message: 'Server error banning user' });
  }
});

// ============================================================================
// POST /api/users/unban/:userId - Unban a user (HR only)
// ============================================================================
router.post('/unban/:userId', protect, requireRole('hr'), async (req, res) => {
  try {
    const { userId } = req.params;
    const hrId = req.user.userId;
    
    // Get user to unban
    const { data: userToUnban, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError || !userToUnban) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Check if user is banned
    if (!userToUnban.is_banned) {
      return res.status(400).json({ message: 'User is not banned' });
    }
    
    // Unban the user
    const { data: unbannedUser, error: unbanError } = await supabase
      .from('users')
      .update({
        is_banned: false,
        banned_at: null,
        banned_by: null,
        ban_reason: null
      })
      .eq('id', userId)
      .select()
      .single();
    
    if (unbanError) {
      console.error('[User Unban] Error:', unbanError);
      return res.status(500).json({ message: 'Server error unbanning user' });
    }
    
    // Send notification to unbanned user
    await createNotification(
      userToUnban.id,
      'Account Unbanned',
      'Your account has been unbanned. You can now log in again.',
      null,
      'unban'
    );
    
    console.log(`[User Unban] User ${userToUnban.email} unbanned by HR ${hrId}`);
    
    const userCamel = toCamelCase(unbannedUser);
    return res.status(200).json({
      message: 'User unbanned successfully',
      user: {
        _id: userCamel.id,
        fullName: userCamel.fullName,
        email: userCamel.email,
        role: userCamel.role,
        isBanned: userCamel.isBanned
      }
    });
    
  } catch (error) {
    console.error('[User Unban] Error:', error.message);
    return res.status(500).json({ message: 'Server error unbanning user' });
  }
});

// ============================================================================
// DELETE /api/users/:userId - Delete a user permanently (HR only)
// ============================================================================
router.delete('/:userId', protect, requireRole('hr'), async (req, res) => {
  try {
    const { userId } = req.params;
    const hrId = req.user.userId;
    
    // Get user to delete
    const { data: userToDelete, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError || !userToDelete) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Prevent self-delete
    if (userToDelete.id === hrId) {
      return res.status(400).json({ message: 'You cannot delete yourself' });
    }
    
    // Prevent deleting other HR users
    if (userToDelete.role === 'hr') {
      return res.status(403).json({ message: 'You cannot delete other HR users' });
    }
    
    // MANUAL CASCADE DELETE - database CASCADE does NOT cover all dependencies
    // Foreign keys with NO ACTION (not CASCADE) will cause deletion to fail:
    // 1. students.college_manager_id → users (NO ACTION)
    // 2. users.banned_by → users (NO ACTION)
    
    // Step 1: Unlink college manager references (students.college_manager_id has NO ACTION)
    // This prevents foreign key violation when deleting college manager users
    const { error: unlinkCollegeError } = await supabase
      .from('students')
      .update({ college_manager_id: null })
      .eq('college_manager_id', userId);
    
    if (unlinkCollegeError) {
      console.error('[User Delete] Error unlinking college manager:', unlinkCollegeError);
      return res.status(500).json({ message: 'Server error unlinking college manager references' });
    }
    
    // Step 2: Unlink banned_by references (users.banned_by has NO ACTION)
    // This prevents foreign key violation when deleting HR users who banned others
    const { error: unlinkBannedByError } = await supabase
      .from('users')
      .update({ banned_by: null })
      .eq('banned_by', userId);
    
    if (unlinkBannedByError) {
      console.error('[User Delete] Error unlinking banned_by:', unlinkBannedByError);
      return res.status(500).json({ message: 'Server error unlinking ban references' });
    }
    
    // Step 3: Now delete the user - CASCADE will handle:
    // - students.user_id → CASCADE deletes student row
    // - supervisor_scores.student_id → CASCADE deletes scores (via students)
    // - supervisor_scores.supervisor_id → CASCADE deletes scores (direct)
    // - final_results.student_id → CASCADE deletes results (via students)
    // - student_feedback.student_id → CASCADE deletes feedback (via students)
    // - journal_entries.student_id → CASCADE deletes journals (via students)
    // - messages.sender_id → CASCADE deletes sent messages
    // - messages.receiver_id → CASCADE deletes received messages
    // - notifications.user_id → CASCADE deletes notifications
    const { error: deleteError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId);
    
    if (deleteError) {
      console.error('[User Delete] Error:', deleteError);
      return res.status(500).json({ message: 'Server error deleting user' });
    }
    
    console.log(`[User Delete] User ${userToDelete.email} (${userToDelete.role}) deleted by HR ${hrId}`);
    
    // Step 4: Delete from Supabase Auth (service role admin access)
    // This removes the user from auth.users table after public.users deletion succeeds
    const { error: authDeleteError } = await supabase.auth.admin.deleteUser(userId);
    
    if (authDeleteError) {
      console.error('[User Delete] Warning: Failed to delete from Supabase Auth:', authDeleteError);
      // Continue anyway - public.users is already deleted
    } else {
      console.log(`[User Delete] Supabase Auth user deleted: ${userId}`);
    }
    
    return res.status(200).json({
      message: 'User deleted successfully',
      deletedUser: {
        _id: userToDelete.id,
        fullName: userToDelete.full_name,
        email: userToDelete.email,
        role: userToDelete.role
      }
    });
    
  } catch (error) {
    console.error('[User Delete] Error:', error.message);
    return res.status(500).json({ message: 'Server error deleting user' });
  }
});

// ============================================================================
// GET /api/users/all - Get all users (HR only)
// ============================================================================
router.get('/all', protect, requireRole('hr'), async (req, res) => {
  try {
    // Get all non-HR users
    const { data: allUsers, error: usersError } = await supabase
      .from('users')
      .select('*')
      .neq('role', 'hr')
      .order('created_at', { ascending: false });
    
    if (usersError) {
      console.error('[Get All Users] Error:', usersError);
      return res.status(500).json({ message: 'Server error retrieving users' });
    }
    
    // Get student details for users with student role
    const usersWithDetails = await Promise.all(allUsers.map(async (user) => {
      const userCamel = toCamelCase(user);
      userCamel._id = userCamel.id; // Add _id alias for MongoDB compatibility
      
      if (user.role === 'student') {
        const { data: student } = await supabase
          .from('students')
          .select('*')
          .eq('user_id', user.id)
          .single();
        
        userCamel.studentDetails = student ? toCamelCase(student) : null;
      }
      
      return userCamel;
    }));
    
    return res.status(200).json({
      message: 'Users retrieved successfully',
      users: usersWithDetails,
      count: usersWithDetails.length
    });
    
  } catch (error) {
    console.error('[Get All Users] Error:', error.message);
    return res.status(500).json({ message: 'Server error retrieving users' });
  }
});

module.exports = router;
