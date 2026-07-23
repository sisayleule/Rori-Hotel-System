// ============================================================================
// STUDENTS ROUTES - SUPABASE VERSION
// ============================================================================
// Handles student profile and results retrieval
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// ============================================================================
// GET /api/students/me - Get authenticated student's profile
// ============================================================================
router.get('/me', protect, requireRole('student'), async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Step 1: Get user document
    const { data: userDoc, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError || !userDoc) {
      return res.status(404).json({ message: "student profile not found" });
    }
    
    // Step 2: Get student document
    const { data: studentDoc, error: studentError } = await supabase
      .from('students')
      .select('*')
      .eq('user_id', userId)
      .single();
    
    if (studentError || !studentDoc) {
      return res.status(404).json({ message: "student profile not found" });
    }
    
    // Step 3: Merge user and student data (MongoDB format)
    // Convert to camelCase and merge
    const userCamel = toCamelCase(userDoc);
    const studentCamel = toCamelCase(studentDoc);
    
    const mergedObj = {
      ...userCamel,
      ...studentCamel,
      userId: userDoc.id,
      user: userCamel
    };
    
    return res.status(200).json(mergedObj);
    
  } catch (error) {
    console.error('Error fetching student unified profile:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ============================================================================
// GET /api/students/my-results - Get authenticated student's published results
// ============================================================================
router.get('/my-results', protect, requireRole('student'), async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Step 1: Get student profile
    const { data: studentDoc, error: studentError } = await supabase
      .from('students')
      .select('id, result_published_by_college, college_name')
      .eq('user_id', userId)
      .single();
    
    if (studentError || !studentDoc) {
      return res.status(404).json({ message: "Student profile not found" });
    }
    
    // Step 2: Get final result for this student
    const { data: resultDoc, error: resultError } = await supabase
      .from('final_results')
      .select('*')
      .eq('student_id', studentDoc.id)
      .single();
    
    if (resultError || !resultDoc) {
      return res.status(200).json({ 
        published: false, 
        message: "your result has not been published yet" 
      });
    }
    
    // Step 3: MANUAL AUTHORIZATION - resultPublishedByCollege gate
    // Result must pass TWO gates to be visible:
    
    // Gate 1: isPublished by HR (stored in final_results.published_at)
    if (!resultDoc.published_at) {
      return res.status(200).json({ 
        published: false, 
        message: "your result has not been published yet" 
      });
    }
    
    // Gate 2: resultPublishedByCollege by college manager (if student has college)
    if (studentDoc.college_name && !studentDoc.result_published_by_college) {
      // Student has a college manager, but manager hasn't published yet
      return res.status(200).json({ 
        published: false, 
        message: "your result has not been published yet" 
      });
    }
    
    // Both gates passed - return result in camelCase
    return res.status(200).json({ 
      published: true, 
      result: toCamelCase(resultDoc) 
    });
    
  } catch (error) {
    console.error('Error loading student final evaluation outcomes:', error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

module.exports = router;
