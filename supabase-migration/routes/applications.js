// ============================================================================
// APPLICATIONS ROUTES - SUPABASE VERSION
// ============================================================================
// Handles HR management of student internship applications
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// Import shared utilities from original server
const { sendApprovalEmail, sendRejectionEmail } = require('../../rori-hotel/server/utils/emailService');
const { createNotification } = require('../../rori-hotel/server/utils/notifications');
const { cloudinary } = require('../../rori-hotel/server/config/cloudinary');

// ============================================================================
// GET /api/applications - Get all student applications (HR only)
// ============================================================================
router.get('/', protect, requireRole('hr'), async (req, res) => {
  try {
    const { data: students, error } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(id, full_name, email)
      `)
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('Error fetching applications for HR list:', error);
      return res.status(500).json({ message: "Internal server error" });
    }
    
    return res.status(200).json(students ? students.map(s => toCamelCase(s)) : []);
    
  } catch (error) {
    console.error('Error fetching applications for HR list:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ============================================================================
// GET /api/applications/:id - Get single student application detail (HR only)
// ============================================================================
router.get('/:id', protect, requireRole('hr'), async (req, res) => {
  try {
    const { data: student, error } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(*)
      `)
      .eq('id', req.params.id)
      .single();
    
    if (error || !student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    // Convert to plain object
    const studentObj = toCamelCase(student);
    
    // Fix internship letter URL
    if (studentObj.internshipLetter) {
      let url = studentObj.internshipLetter;
      url = url.replace(/\/s--[^/]+--\//, '/');
      
      const isPDF = url.toLowerCase().includes('.pdf') ||
                    (url.toLowerCase().includes('internship-letter') && !url.toLowerCase().match(/\.(jpg|jpeg|png|webp|gif)(\?|$)/i));
      const isImage = url.toLowerCase().match(/\.(jpg|jpeg|png|webp|gif)(\?|$)/i);
      
      if (isPDF) {
        url = url.replace('/image/upload/', '/raw/upload/');
        url = url.replace('/auto/upload/', '/raw/upload/');
        if (!url.toLowerCase().endsWith('.pdf')) {
          url = url + '.pdf';
        }
        console.log('[Application Detail] PDF URL cleaned:', url);
      } else if (isImage) {
        url = url.replace('/raw/upload/', '/image/upload/');
        url = url.replace('/auto/upload/', '/image/upload/');
        console.log('[Application Detail] Image URL cleaned:', url);
      }
      
      studentObj.internshipLetter = url;
      console.log('[Application Detail] Final internshipLetter URL:', url);
    }
    
    return res.status(200).json(studentObj);
    
  } catch (err) {
    console.error('[Application Detail] Error:', err.message);
    return res.status(500).json({ error: 'Server error' });
  }
});

// ============================================================================
// PUT /api/applications/:id/approve - Approve student application (HR only)
// ============================================================================
router.put('/:id/approve', protect, requireRole('hr'), async (req, res) => {
  try {
    const { startDate, endDate, departmentRotationOrder, currentDepartment } = req.body;
    
    // Validate required fields
    if (!startDate || !endDate || !departmentRotationOrder || !currentDepartment) {
      return res.status(400).json({ message: "please provide start date end date department rotation order and current department" });
    }
    
    if (!Array.isArray(departmentRotationOrder) || departmentRotationOrder.length !== 4) {
      return res.status(400).json({ message: "department rotation order must be an array of 4 departments" });
    }
    
    const studentId = req.params.id;
    
    // Get student
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('*, userId:users!students_user_id_fkey(id, email, full_name)')
      .eq('id', studentId)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: "student not found" });
    }
    
    // Update student
    const { data: updatedStudent, error: updateError } = await supabase
      .from('students')
      .update({
        status: 'approved',
        start_date: startDate,
        end_date: endDate,
        department_rotation_order: departmentRotationOrder,
        current_department: currentDepartment,
        completed_departments: [],
        rejection_note: '',
        is_approved_for_grading: true
      })
      .eq('id', studentId)
      .select()
      .single();
    
    if (updateError) {
      console.error('Error approving student application:', updateError);
      return res.status(500).json({ message: "Internal server error" });
    }
    
    // Create notification
    await createNotification(
      student.userId.id,
      'Internship Approved',
      `Congratulations! Your internship application at Rori Hotel has been approved. You will start in the ${currentDepartment} department.`,
      '/student/dashboard',
      'approval'
    );
    
    // Send email
    if (student.userId && student.userId.email) {
      await sendApprovalEmail(student.userId.email, student.userId.full_name, startDate);
    }
    
    return res.status(200).json({ 
      message: "student approved successfully", 
      student: toCamelCase(updatedStudent) 
    });
    
  } catch (error) {
    console.error('Error approving student application:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ============================================================================
// PUT /api/applications/:id/reject - Reject student application (HR only)
// ============================================================================
router.put('/:id/reject', protect, requireRole('hr'), async (req, res) => {
  try {
    const { rejectionNote } = req.body;
    
    if (!rejectionNote) {
      return res.status(400).json({ message: "please provide a rejection reason" });
    }
    
    const studentId = req.params.id;
    
    // Get student
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('*, userId:users!students_user_id_fkey(id, email, full_name)')
      .eq('id', studentId)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: "student not found" });
    }
    
    // Update student
    const { data: updatedStudent, error: updateError } = await supabase
      .from('students')
      .update({
        status: 'rejected',
        rejection_note: rejectionNote
      })
      .eq('id', studentId)
      .select()
      .single();
    
    if (updateError) {
      console.error('Error rejecting student application:', updateError);
      return res.status(500).json({ message: "Internal server error" });
    }
    
    // Create notification
    await createNotification(
      student.userId.id,
      'Application Update',
      `There has been an update on your internship application. Please check your dashboard.`,
      '/student/dashboard',
      'rejection'
    );
    
    // Send email
    if (student.userId && student.userId.email) {
      await sendRejectionEmail(student.userId.email, student.userId.full_name, rejectionNote);
    }
    
    return res.status(200).json({ 
      message: "application rejected", 
      student: toCamelCase(updatedStudent) 
    });
    
  } catch (error) {
    console.error('Error rejecting student application:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ============================================================================
// PUT /api/applications/:id/toggle-grading - Toggle grading approval (HR only)
// ============================================================================
router.put('/:id/toggle-grading', protect, requireRole('hr'), async (req, res) => {
  try {
    const studentId = req.params.id;
    
    // Get current student
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('is_approved_for_grading, user_id')
      .eq('id', studentId)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: "student record not found" });
    }
    
    // Toggle grading approval
    const newStatus = !student.is_approved_for_grading;
    
    const { data: updatedStudent, error: updateError } = await supabase
      .from('students')
      .update({ is_approved_for_grading: newStatus })
      .eq('id', studentId)
      .select()
      .single();
    
    if (updateError) {
      console.error('Error toggling student grading status:', updateError);
      return res.status(500).json({ message: "Internal server error" });
    }
    
    // Create notification
    await createNotification(
      student.user_id,
      newStatus ? 'Rotation Grading Unlocked' : 'Rotation Grading Locked',
      newStatus
        ? 'HR has authorized your departmental supervisors to submit your performance scores.'
        : 'HR has temporarily locked your rotation score submission.',
      '/student/dashboard',
      'score'
    );
    
    return res.status(200).json({
      message: `Grading status updated to ${newStatus ? "authorized" : "locked"}`,
      student: toCamelCase(updatedStudent)
    });
    
  } catch (error) {
    console.error('Error toggling student grading status:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ============================================================================
// PUT /api/applications/:id/next-department - Move to next department (HR only)
// ============================================================================
router.put('/:id/next-department', protect, requireRole('hr'), async (req, res) => {
  try {
    const studentId = req.params.id;
    
    // Get student
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('*')
      .eq('id', studentId)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: "student not found" });
    }
    
    // Validate rotation order
    if (!student.department_rotation_order || student.department_rotation_order.length !== 4) {
      return res.status(400).json({ message: "student does not have a valid rotation order configured" });
    }
    
    // Find current index
    const currentIndex = student.department_rotation_order.indexOf(student.current_department);
    
    // Check if at last department
    if (currentIndex === student.department_rotation_order.length - 1) {
      return res.status(400).json({ message: "student has already completed all departments in rotation" });
    }
    
    // Build new completed departments array
    const completedDepartments = student.completed_departments || [];
    if (!completedDepartments.includes(student.current_department)) {
      completedDepartments.push(student.current_department);
    }
    
    // Get next department
    const nextDepartment = student.department_rotation_order[currentIndex + 1];
    
    // Update student
    const { data: updatedStudent, error: updateError } = await supabase
      .from('students')
      .update({
        current_department: nextDepartment,
        completed_departments: completedDepartments
      })
      .eq('id', studentId)
      .select()
      .single();
    
    if (updateError) {
      console.error('Error moving student to next department:', updateError);
      return res.status(500).json({ message: "Internal server error" });
    }
    
    // Create notification
    await createNotification(
      student.user_id,
      'Department Rotation Update',
      `You have moved to the next department in your rotation: ${nextDepartment}. Good luck!`,
      '/student/dashboard',
      'rotation'
    );
    
    return res.status(200).json({
      message: "student moved to next department successfully",
      student: toCamelCase(updatedStudent)
    });
    
  } catch (error) {
    console.error('Error moving student to next department:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

module.exports = router;
