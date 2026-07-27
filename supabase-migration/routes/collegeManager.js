// ============================================================================
// COLLEGE MANAGER ROUTES - SUPABASE VERSION
// ============================================================================
// Handles college manager dashboard and result publishing to students
// College managers can view and publish results for students from their college
// CRITICAL: Manual authorization - college managers scoped to their own college_name
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');
const { createNotification } = require('./utils/notifications');

// ============================================================================
// GET /api/college-manager/my-students - Get all students from manager's college
// ============================================================================
router.get('/my-students', protect, requireRole('college_manager'), async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get college manager's college name
    const { data: collegeManagerUser, error: userError } = await supabase
      .from('users')
      .select('college_name')
      .eq('id', userId)
      .single();
    
    if (userError || !collegeManagerUser || !collegeManagerUser.college_name) {
      return res.status(403).json({ message: 'College manager account not properly configured' });
    }
    
    const managerCollegeName = collegeManagerUser.college_name;
    
    // MANUAL AUTHORIZATION - Get only students from this manager's college
    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(id, full_name, email, profile_photo)
      `)
      .eq('college_name', managerCollegeName)
      .order('created_at', { ascending: false });
    
    if (studentsError) {
      console.error('[College Manager] Error fetching students:', studentsError);
      return res.status(500).json({ message: 'Error fetching students' });
    }
    
    // Enrich each student with their final result status
    const enrichedStudents = await Promise.all((students || []).map(async (student) => {
      // Check if a final_results row exists for this student
      const { data: finalResult, error: resultError } = await supabase
        .from('final_results')
        .select('published_at')
        .eq('student_id', student.id)
        .single();
      
      // Determine result status based on published_at and result_published_by_college
      let resultStatus = 'no_result'; // Default: HR hasn't published yet
      
      if (!resultError && finalResult && finalResult.published_at) {
        // HR has published (final_results row exists with published_at)
        if (student.result_published_by_college === true) {
          resultStatus = 'published'; // College manager has published to student
        } else {
          resultStatus = 'pending_review'; // HR published but college manager hasn't
        }
      }
      
      return {
        ...student,
        resultStatus: resultStatus // Add computed status field
      };
    }));
    
    return res.status(200).json(enrichedStudents.map(s => toCamelCase(s)));
    
  } catch (error) {
    console.error('[College Manager] Error in my-students:', error);
    return res.status(500).json({ message: 'Server error fetching students' });
  }
});

// ============================================================================
// GET /api/college-manager/my-students/:studentId/result - Get specific student's result
// ============================================================================
router.get('/my-students/:studentId/result', protect, requireRole('college_manager'), async (req, res) => {
  try {
    const userId = req.user.userId;
    const studentId = req.params.studentId;
    
    // Get college manager's college name
    const { data: collegeManagerUser, error: userError } = await supabase
      .from('users')
      .select('college_name')
      .eq('id', userId)
      .single();
    
    if (userError || !collegeManagerUser || !collegeManagerUser.college_name) {
      return res.status(403).json({ message: 'College manager account not properly configured' });
    }
    
    const managerCollegeName = collegeManagerUser.college_name;
    
    // Get student and verify they belong to this manager's college
    const { data: students, error: studentError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(id, full_name, email, profile_photo)
      `)
      .eq('id', studentId);
    
    if (studentError) {
      console.error('[College Manager] Error fetching student:', studentError);
      return res.status(500).json({ message: 'Error fetching student' });
    }
    
    if (!students || students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    const student = students[0];
    
    // MANUAL AUTHORIZATION - Verify student belongs to this manager's college
    if (student.college_name !== managerCollegeName) {
      return res.status(403).json({ message: 'You can only view results for students from your college' });
    }
    
    // Get final result for this student
    const { data: finalResult, error: resultError } = await supabase
      .from('final_results')
      .select('*')
      .eq('student_id', studentId)
      .not('published_at', 'is', null) // Only published results
      .single();
    
    if (resultError || !finalResult) {
      return res.status(404).json({ 
        message: 'No published result found for this student',
        student: toCamelCase(student)
      });
    }
    
    // Get all supervisor scores for this student
    const { data: scores, error: scoresError } = await supabase
      .from('supervisor_scores')
      .select('*')
      .eq('student_id', studentId);
    
    return res.status(200).json({
      student: toCamelCase(student),
      result: toCamelCase(finalResult),
      scores: scores ? scores.map(s => toCamelCase(s)) : []
    });
    
  } catch (error) {
    console.error('[College Manager] Error fetching student result:', error);
    return res.status(500).json({ message: 'Server error fetching student result' });
  }
});

// ============================================================================
// POST /api/college-manager/publish-to-student/:studentId - Publish result to student
// CRITICAL: Sets result_published_by_college = true and college_published_at = now()
// ============================================================================
router.post('/publish-to-student/:studentId', protect, requireRole('college_manager'), async (req, res) => {
  try {
    const userId = req.user.userId;
    const studentId = req.params.studentId;
    
    // Get college manager's college name
    const { data: collegeManagerUser, error: userError } = await supabase
      .from('users')
      .select('college_name, full_name')
      .eq('id', userId)
      .single();
    
    if (userError || !collegeManagerUser || !collegeManagerUser.college_name) {
      return res.status(403).json({ message: 'College manager account not properly configured' });
    }
    
    const managerCollegeName = collegeManagerUser.college_name;
    
    // Get student and verify they belong to this manager's college
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('college_name, user_id, result_published_by_college')
      .eq('id', studentId)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    // MANUAL AUTHORIZATION - Verify student belongs to this manager's college
    if (student.college_name !== managerCollegeName) {
      return res.status(403).json({ 
        message: 'You can only publish results for students from your college' 
      });
    }
    
    // Check if result already published by college
    if (student.result_published_by_college === true) {
      return res.status(400).json({ 
        message: 'Result has already been published to this student' 
      });
    }
    
    // Verify HR has published the result first
    const { data: finalResult, error: resultError } = await supabase
      .from('final_results')
      .select('published_at')
      .eq('student_id', studentId)
      .single();
    
    if (resultError || !finalResult || !finalResult.published_at) {
      return res.status(400).json({ 
        message: 'HR has not published this result yet. Results must be published by HR before you can release them to students.' 
      });
    }
    
    // CRITICAL: Set result_published_by_college = true and college_published_at = now()
    const { data: updatedStudent, error: updateError } = await supabase
      .from('students')
      .update({
        result_published_by_college: true,
        college_published_at: new Date().toISOString()
      })
      .eq('id', studentId)
      .select()
      .single();
    
    if (updateError) {
      console.error('[College Manager] Error publishing result:', updateError);
      return res.status(500).json({ message: 'Error publishing result to student' });
    }
    
    // Create notification for student
    await createNotification(
      student.user_id,
      'Result Published',
      `Your internship result has been reviewed and published by your college manager. You can now view your scores and download your certificate.`,
      '/student/results',
      'result'
    );
    
    console.log(`[College Manager] Result published to student ${studentId} by college manager from ${managerCollegeName}`);
    
    return res.status(200).json({
      message: 'Result successfully published to student',
      student: toCamelCase(updatedStudent)
    });
    
  } catch (error) {
    console.error('[College Manager] Error publishing result:', error);
    return res.status(500).json({ message: 'Server error publishing result' });
  }
});

// ============================================================================
// GET /api/college-manager/download-report - Download college performance report
// ============================================================================
router.get('/download-report', protect, requireRole('college_manager'), async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get college manager's college name
    const { data: collegeManagerUser, error: userError } = await supabase
      .from('users')
      .select('college_name')
      .eq('id', userId)
      .single();
    
    if (userError || !collegeManagerUser || !collegeManagerUser.college_name) {
      return res.status(403).json({ message: 'College manager account not properly configured' });
    }
    
    const managerCollegeName = collegeManagerUser.college_name;
    
    // MANUAL AUTHORIZATION - Get only students from this manager's college
    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select(`
        id,
        university_name,
        status,
        start_date,
        end_date,
        current_department,
        result_published_by_college,
        college_published_at,
        userId:users!students_user_id_fkey(full_name, email)
      `)
      .eq('college_name', managerCollegeName);
    
    if (studentsError) {
      console.error('[College Manager] Error fetching report data:', studentsError);
      return res.status(500).json({ message: 'Error generating report' });
    }
    
    // Get results for all students from this college
    const studentIds = (students || []).map(s => s.id);
    
    let results = [];
    if (studentIds.length > 0) {
      const { data: finalResults } = await supabase
        .from('final_results')
        .select('student_id, overall_score, published_at')
        .in('student_id', studentIds)
        .not('published_at', 'is', null);
      
      results = finalResults || [];
    }
    
    // Build report data
    const reportData = (students || []).map(student => {
      const result = results.find(r => r.student_id === student.id);
      
      return {
        studentName: student.userId ? student.userId.full_name : 'N/A',
        email: student.userId ? student.userId.email : 'N/A',
        universityName: student.university_name || 'N/A',
        status: student.status,
        currentDepartment: student.current_department || 'N/A',
        averageScore: result ? Number(result.overall_score) : null,
        resultPublished: result ? true : false,
        publishedToStudent: student.result_published_by_college,
        publishedDate: student.college_published_at
      };
    });
    
    return res.status(200).json({
      collegeName: managerCollegeName,
      totalStudents: reportData.length,
      report: reportData,
      generatedAt: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('[College Manager] Error generating report:', error);
    return res.status(500).json({ message: 'Server error generating report' });
  }
});

// ============================================================================
// GET /api/college-manager/statistics - Get college dashboard statistics
// ============================================================================
router.get('/statistics', protect, requireRole('college_manager'), async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get college manager's college name
    const { data: collegeManagerUser, error: userError } = await supabase
      .from('users')
      .select('college_name')
      .eq('id', userId)
      .single();
    
    if (userError || !collegeManagerUser || !collegeManagerUser.college_name) {
      return res.status(403).json({ message: 'College manager account not properly configured' });
    }
    
    const managerCollegeName = collegeManagerUser.college_name;
    
    // MANUAL AUTHORIZATION - Count students from this manager's college only
    const { count: totalStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('college_name', managerCollegeName);
    
    const { count: pendingStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('college_name', managerCollegeName)
      .eq('status', 'pending');
    
    const { count: approvedStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('college_name', managerCollegeName)
      .eq('status', 'approved');
    
    const { count: rejectedStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('college_name', managerCollegeName)
      .eq('status', 'rejected');
    
    // Count published results
    const { data: studentsWithResults } = await supabase
      .from('students')
      .select('id')
      .eq('college_name', managerCollegeName);
    
    const studentIds = (studentsWithResults || []).map(s => s.id);
    
    let publishedResults = 0;
    let pendingPublish = 0;
    
    if (studentIds.length > 0) {
      const { data: results } = await supabase
        .from('final_results')
        .select('student_id, published_at')
        .in('student_id', studentIds)
        .not('published_at', 'is', null);
      
      publishedResults = results ? results.length : 0;
      
      // Count how many are published by HR but not yet by college
      const { count: pendingCount } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('college_name', managerCollegeName)
        .eq('result_published_by_college', false)
        .in('id', studentIds);
      
      pendingPublish = pendingCount || 0;
    }
    
    return res.status(200).json({
      collegeName: managerCollegeName,
      totalStudents: totalStudents || 0,
      pendingStudents: pendingStudents || 0,
      approvedStudents: approvedStudents || 0,
      rejectedStudents: rejectedStudents || 0,
      publishedResults: publishedResults,
      pendingPublish: pendingPublish
    });
    
  } catch (error) {
    console.error('[College Manager] Error fetching statistics:', error);
    return res.status(500).json({ message: 'Server error fetching statistics' });
  }
});

module.exports = router;
