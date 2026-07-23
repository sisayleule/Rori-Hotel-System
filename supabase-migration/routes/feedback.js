// ============================================================================
// FEEDBACK ROUTES - SUPABASE VERSION
// ============================================================================
// Handles student feedback submissions and HR viewing
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// Import shared utilities from original server
const { notifyAllWithRole } = require('../../rori-hotel/server/utils/notifications');

// ============================================================================
// POST /api/feedback - Submit student feedback
// ============================================================================
router.post('/', protect, requireRole('student'), async (req, res) => {
  try {
    const { targetDepartment, feedbackType, message } = req.body;
    
    // Validate required fields
    if (!feedbackType || !message) {
      return res.status(400).json({ message: "please fill in all required fields" });
    }
    
    const userId = req.user.userId;
    
    // Get student record
    const { data: studentDoc, error: studentError } = await supabase
      .from('students')
      .select('id')
      .eq('user_id', userId)
      .single();
    
    if (studentError || !studentDoc) {
      return res.status(404).json({ message: "Student profile not found" });
    }
    
    // Create feedback entry
    const { error: insertError } = await supabase
      .from('student_feedback')
      .insert({
        student_id: studentDoc.id,
        target_department: targetDepartment || null,
        feedback_type: feedbackType,
        message: message
      });
    
    if (insertError) {
      console.error('Error submitting student feedback:', insertError);
      return res.status(500).json({ message: "Internal server error" });
    }
    
    // Notify all HR users
    await notifyAllWithRole(
      'hr',
      'New Student Feedback',
      `A student has submitted new feedback. Please review it.`,
      '/hr/dashboard',
      'feedback'
    );
    
    return res.status(201).json({ message: "feedback submitted successfully thank you for helping us improve" });
    
  } catch (error) {
    console.error('Error submitting student feedback:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ============================================================================
// GET /api/feedback - Get all feedback (HR only)
// ============================================================================
router.get('/', protect, requireRole('hr'), async (req, res) => {
  try {
    // Get all feedback with student details
    const { data: feedbacks, error: feedbacksError } = await supabase
      .from('student_feedback')
      .select(`
        *,
        studentId:students!student_feedback_student_id_fkey(
          id,
          university_name,
          userId:users!students_user_id_fkey(id, full_name)
        )
      `)
      .order('created_at', { ascending: false });
    
    if (feedbacksError) {
      console.error('Error listing student feedbacks:', feedbacksError);
      return res.status(500).json({ message: "Could not retrieve student feedbacks" });
    }
    
    // Format response to match MongoDB structure
    const compiledFeedbacks = (feedbacks || []).map(feedbackDoc => {
      const studentProfile = feedbackDoc.studentId;
      let studentName = 'Academic Intern';
      let universityName = 'University';
      let studentIdVal = null;
      
      if (studentProfile) {
        studentIdVal = studentProfile.id;
        universityName = studentProfile.university_name || 'University';
        if (studentProfile.userId) {
          studentName = studentProfile.userId.full_name || 'Academic Intern';
        }
      }
      
      return {
        _id: feedbackDoc.id,
        studentId: studentIdVal,
        studentName: studentName,
        universityName: universityName,
        targetDepartment: feedbackDoc.target_department,
        feedbackType: feedbackDoc.feedback_type,
        message: feedbackDoc.message,
        createdAt: feedbackDoc.created_at
      };
    });
    
    return res.status(200).json(compiledFeedbacks);
    
  } catch (error) {
    console.error('Error listing student feedbacks:', error);
    return res.status(500).json({ message: "Could not retrieve student feedbacks" });
  }
});

module.exports = router;
