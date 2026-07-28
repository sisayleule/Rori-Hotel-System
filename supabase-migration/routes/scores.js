// ============================================================================
// SCORES ROUTES - SUPABASE VERSION
// ============================================================================
// Handles supervisor score submission and HR result compilation
// Maintains exact API contract compatibility with MongoDB version
// Score calculation is now handled by Postgres trigger (replaces Mongoose hook)
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// Import shared utilities from local utils folder
const { sendResultEmail, sendCertificateReadyEmail } = require('./utils/emailService');
const { createNotification, notifyAllWithRole } = require('./utils/notifications');
const { generateCertificate } = require('./utils/certificateGenerator');
const { calculateBadges } = require('./utils/badgeService');

const logScoreDebug = (...args) => {
  if (process.env.NODE_ENV !== 'production') {
    console.log(...args);
  }
};

// ============================================================================
// GET /api/scores/my-students - Get students in supervisor's department
// ============================================================================
router.get('/my-students', protect, requireRole('supervisor_fo', 'supervisor_hk', 'supervisor_kt', 'supervisor_fb'), async (req, res) => {
  try {
    // Define department mapping
    const departmentMap = {
      supervisor_fo: 'Front Office',
      supervisor_hk: 'Housekeeping',
      supervisor_kt: 'Kitchen',
      supervisor_fb: 'F&B Service'
    };
    
    const assignedDept = departmentMap[req.user.role];
    
    // Get approved students in supervisor's department
    const { data: rawStudents, error: studentsError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(id, full_name, email)
      `)
      .eq('status', 'approved')
      .eq('current_department', assignedDept);
    
    if (studentsError) {
      console.error('Error fetching students:', studentsError);
      return res.status(500).json({ message: "Could not fetch students list" });
    }
    
    // Check which students already have scores submitted by this supervisor
    const compiledStudents = [];
    
    for (const student of rawStudents || []) {
      // Check if supervisor already submitted score for this student
      const { data: existingScore } = await supabase
        .from('supervisor_scores')
        .select('score')
        .eq('student_id', student.id)
        .eq('supervisor_id', req.user.userId)
        .maybeSingle();
      
      const studentWithId = toCamelCase(student);
      studentWithId._id = studentWithId.id; // Add _id alias for MongoDB compatibility
      studentWithId.supervisorScore = existingScore ? existingScore.score : null; // Add score if exists
      studentWithId.scoreSubmitted = existingScore ? true : false; // Add submission flag
      
      compiledStudents.push(studentWithId); // Push flat object, not nested
    }
    
    return res.status(200).json(compiledStudents); // Return flat array directly
    
  } catch (err) {
    console.error('Error fetching supervisor student directory list:', err);
    return res.status(500).json({ message: "Could not fetch students list" });
  }
});

// ============================================================================
// GET /api/scores/my-students/:id - Get individual student detail for supervisor
// ============================================================================
router.get('/my-students/:id', protect, requireRole('supervisor_fo', 'supervisor_hk', 'supervisor_kt', 'supervisor_fb'), async (req, res) => {
  try {
    // Define department mapping
    const departmentMap = {
      supervisor_fo: 'Front Office',
      supervisor_hk: 'Housekeeping',
      supervisor_kt: 'Kitchen',
      supervisor_fb: 'F&B Service'
    };
    
    const assignedDept = departmentMap[req.user.role];
    const studentId = req.params.id;
    
    // Query student and verify they're in supervisor's department
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(*)
      `)
      .eq('id', studentId)
      .eq('status', 'approved')
      .eq('current_department', assignedDept)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: 'Student not found or not assigned to your department' });
    }
    
    // Check if supervisor already submitted score
    const { data: existingScore } = await supabase
      .from('supervisor_scores')
      .select('*')
      .eq('student_id', studentId)
      .eq('supervisor_id', req.user.userId)
      .maybeSingle();
    
    const studentWithId = toCamelCase(student);
    studentWithId._id = studentWithId.id;
    
    return res.status(200).json({
      student: studentWithId,
      scoreSubmitted: existingScore ? true : false,
      existingScore: existingScore ? toCamelCase(existingScore) : null
    });
    
  } catch (err) {
    console.error('Error fetching student detail for supervisor:', err);
    return res.status(500).json({ message: 'Could not fetch student details' });
  }
});

// ============================================================================
// POST /api/scores - Submit supervisor score for student
// ============================================================================
router.post('/', protect, requireRole('supervisor_fo', 'supervisor_hk', 'supervisor_kt', 'supervisor_fb'), async (req, res) => {
  try {
    // Define department mapping
    const departmentMap = {
      supervisor_fo: 'Front Office',
      supervisor_hk: 'Housekeeping',
      supervisor_kt: 'Kitchen',
      supervisor_fb: 'F&B Service'
    };
    
    const assignedDept = departmentMap[req.user.role];
    
    // Extract parameters from request body
    const studentId = req.body.studentId;
    const score = Number(req.body.score); // Frontend-calculated (for validation only)
    const technicalSkills = Number(req.body.technicalSkills);
    const communication = Number(req.body.communication);
    const teamwork = Number(req.body.teamwork);
    const professionalism = Number(req.body.professionalism);
    const comments = req.body.comments;
    
    logScoreDebug('[Score Submission] Parsed values:', {
      studentId, score, technicalSkills, communication, teamwork, professionalism, comments
    });
    
    // Validate overall score (though trigger will recalculate)
    if (isNaN(score) || score < 0 || score > 100) {
      logScoreDebug('[Score Submission] Overall score validation failed:', score);
      return res.status(400).json({ message: "Score must be a number between 0 and 100" });
    }
    
    // Validate all 4 sub-scores
    if (isNaN(technicalSkills) || technicalSkills < 0 || technicalSkills > 100) {
      logScoreDebug('[Score Submission] Technical skills validation failed:', technicalSkills);
      return res.status(400).json({ message: "Technical skills score must be a number between 0 and 100" });
    }
    if (isNaN(communication) || communication < 0 || communication > 100) {
      logScoreDebug('[Score Submission] Communication validation failed:', communication);
      return res.status(400).json({ message: "Communication score must be a number between 0 and 100" });
    }
    if (isNaN(teamwork) || teamwork < 0 || teamwork > 100) {
      logScoreDebug('[Score Submission] Teamwork validation failed:', teamwork);
      return res.status(400).json({ message: "Teamwork score must be a number between 0 and 100" });
    }
    if (isNaN(professionalism) || professionalism < 0 || professionalism > 100) {
      logScoreDebug('[Score Submission] Professionalism validation failed:', professionalism);
      return res.status(400).json({ message: "Professionalism score must be a number between 0 and 100" });
    }
    
    logScoreDebug('[Score Submission] All validations passed');
    
    const supervisorUserId = req.user.userId;
    logScoreDebug('[Score Submission] Supervisor ID:', supervisorUserId);
    
    // Verify student exists and grading is approved
    logScoreDebug('[Score Submission] Checking student grading approval...');
    const { data: studentCheck, error: studentError } = await supabase
      .from('students')
      .select('id, is_approved_for_grading, current_department')
      .eq('id', studentId)
      .single();
    
    logScoreDebug('[Score Submission] Student found:', studentCheck ? 'YES' : 'NO');
    if (studentError || !studentCheck) {
      logScoreDebug('[Score Submission] ERROR: Student not found');
      return res.status(404).json({ message: "Student record not found" });
    }
    
    logScoreDebug('[Score Submission] Student isApprovedForGrading:', studentCheck.is_approved_for_grading);
    if (!studentCheck.is_approved_for_grading) {
      logScoreDebug('[Score Submission] ERROR: Grading locked by HR');
      return res.status(400).json({ message: "Grading is currently locked by HR for this student" });
    }
    
    if (studentCheck.current_department !== assignedDept) {
      return res.status(403).json({ message: "You can only submit scores for students in your current department" });
    }
    
    logScoreDebug('[Score Submission] Grading approval check passed');
    
    // Check if score already exists
    const { data: existingScoreLog } = await supabase
      .from('supervisor_scores')
      .select('id')
      .eq('student_id', studentId)
      .eq('supervisor_id', supervisorUserId)
      .single();
    
    // Abort if score already submitted (no isSubmitted field in Supabase version)
    if (existingScoreLog) {
      return res.status(400).json({ message: "score already submitted and locked" });
    }
    
    // Insert new score (trigger will auto-calculate overall score)
    const { data: savedScore, error: insertError } = await supabase
      .from('supervisor_scores')
      .insert({
        student_id: studentId,
        supervisor_id: supervisorUserId,
        department: assignedDept,
        technical_skills: technicalSkills,
        communication: communication,
        teamwork: teamwork,
        professionalism: professionalism
        // score field will be auto-calculated by trigger
      })
      .select()
      .single();
    
    if (insertError) {
      console.error('Error inserting supervisor score:', insertError);
      return res.status(500).json({ message: "Could not submit evaluation score" });
    }
    
    // Send notification to HR
    try {
      const { data: studentDoc } = await supabase
        .from('students')
        .select('user_id, users!students_user_id_fkey(full_name)')
        .eq('id', studentId)
        .single();
      
      if (studentDoc && studentDoc.users) {
        await notifyAllWithRole(
          'hr',
          'Supervisor Score Submitted',
          `The supervisor for ${assignedDept} has submitted an evaluation score of ${savedScore.score} for ${studentDoc.users.full_name}.`,
          '/hr/scores'
        );
      }
    } catch (notifErr) {
      console.error('Failed to notify HR about supervisor score:', notifErr);
    }
    
    return res.status(201).json({
      message: "score submitted and locked",
      score: toCamelCase(savedScore)
    });
    
  } catch (err) {
    console.error('Error submitting supervisor scores:', err);
    return res.status(500).json({ message: "Could not submit evaluation score" });
  }
});

// ============================================================================
// GET /api/scores/student/:studentId - Get all scores for a student (HR only)
// ============================================================================
router.get('/student/:studentId', protect, requireRole('hr'), async (req, res) => {
  try {
    const studentId = req.params.studentId;
    
    // Fetch all scores for this student with supervisor details
    const { data: scores, error: scoresError } = await supabase
      .from('supervisor_scores')
      .select(`
        *,
        supervisorId:users!supervisor_scores_supervisor_id_fkey(id, full_name, role)
      `)
      .eq('student_id', studentId);
    
    if (scoresError) {
      console.error('Error fetching scores:', scoresError);
      return res.status(500).json({ message: "Could not load supervisor scores" });
    }
    
    // Check if all 4 departments submitted
    const allSubmitted = scores && scores.length === 4;
    
    // Calculate average score if all submitted
    let averageScore = null;
    if (allSubmitted) {
      const sumOfScores = scores.reduce((acc, scoreItem) => acc + Number(scoreItem.score), 0);
      averageScore = Number((sumOfScores / 4).toFixed(1));
    }
    
    // Get final result if exists
    const { data: finalResult } = await supabase
      .from('final_results')
      .select('*')
      .eq('student_id', studentId)
      .single();
    
    return res.status(200).json({
      scores: scores ? scores.map(s => toCamelCase(s)) : [],
      allSubmitted: allSubmitted,
      averageScore: averageScore,
      finalResult: finalResult ? toCamelCase(finalResult) : null
    });
    
  } catch (err) {
    console.error('Error fetching student scores overview:', err);
    return res.status(500).json({ message: "Could not load supervisor scores" });
  }
});

// ============================================================================
// POST /api/scores/results/:studentId - Compile and publish final result (HR only)
// ============================================================================
router.post('/results/:studentId', protect, requireRole('hr'), async (req, res) => {
  console.log('\n========== POST /results/:studentId HANDLER ENTERED ==========');
  console.log('[POST /results/:studentId] studentId:', req.params.studentId);
  console.log('[POST /results/:studentId] User:', req.user?.userId, req.user?.role);
  console.log('[POST /results/:studentId] Full URL:', req.originalUrl);
  console.log('[POST /results/:studentId] Method:', req.method);
  console.log('===============================================================\n');
  
  try {
    const studentId = req.params.studentId;
    const departmentFeedback = req.body.departmentFeedback;
    const hrGeneralFeedback = req.body.hrGeneralFeedback;
    
    // Get all scores for this student
    const { data: scores, error: scoresError } = await supabase
      .from('supervisor_scores')
      .select('*')
      .eq('student_id', studentId);
    
    if (scoresError) {
      console.error('Error fetching scores:', scoresError);
      return res.status(500).json({ message: "Could not fetch scores" });
    }
    
    // Require all 4 scores before publishing
    if (!scores || scores.length < 4) {
      return res.status(400).json({ message: "all 4 supervisor scores must be submitted before publishing" });
    }
    
    // Calculate overall score
    const totalSum = scores.reduce((acc, rating) => acc + Number(rating.score), 0);
    const overallScore = Number((totalSum / 4).toFixed(1));
    
    // Find best department
    const sortedScores = [...scores].sort((p1, p2) => Number(p2.score) - Number(p1.score));
    const bestDepartment = sortedScores[0].department;
    
    // Get student document for certificate generation
    console.log('[POST /results/:studentId] Fetching student with ID:', studentId);
    const { data: studentDoc, error: studentDocError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(id, full_name, email)
      `)
      .eq('id', studentId)
      .single();
    
    console.log('[POST /results/:studentId] Student query result:');
    console.log('  - studentDoc:', JSON.stringify(studentDoc, null, 2));
    console.log('  - studentDocError:', JSON.stringify(studentDocError, null, 2));
    console.log('  - studentDoc exists?', !!studentDoc);
    console.log('  - studentDocError exists?', !!studentDocError);
    
    if (studentDocError || !studentDoc) {
      console.error('[POST /results/:studentId] STUDENT NOT FOUND - Returning 404');
      console.error('  - Looked for student with id =', studentId);
      console.error('  - Error:', studentDocError);
      return res.status(404).json({ message: "Student not found" });
    }
    
    // Count journal entries
    const { count: journalCount } = await supabase
      .from('journal_entries')
      .select('*', { count: 'exact', head: true })
      .eq('student_id', studentId);
    
    // Count feedback submissions
    const { count: feedbackCount } = await supabase
      .from('student_feedback')
      .select('*', { count: 'exact', head: true })
      .eq('student_id', studentId);
    
    // Build department scores array
    const departmentScores = scores.map(score => ({
      department: score.department,
      score: Number(score.score)
    }));
    
    // Calculate badges
    const badges = calculateBadges({
      overallScore: overallScore,
      departmentScores: departmentScores,
      journalCount: journalCount || 0,
      feedbackCount: feedbackCount || 0,
      completedDepartments: studentDoc.completed_departments || []
    });
    
    // Generate certificate
    let certificateUrl = null;
    try {
      const certificateData = {
        studentName: studentDoc.userId.full_name,
        universityName: studentDoc.university_name || 'University',
        studentIdNumber: studentDoc.student_id_number || studentDoc.id.substring(0, 8).toUpperCase(),
        internshipPeriod: {
          startDate: studentDoc.start_date ? new Date(studentDoc.start_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A',
          endDate: studentDoc.end_date ? new Date(studentDoc.end_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'
        },
        overallScore: overallScore,
        bestDepartment: bestDepartment,
        departmentScores: departmentScores,
        hrFeedback: hrGeneralFeedback || 'Completed internship successfully.',
        badges: badges,
        generatedDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        certificateId: `CERT-${studentDoc.student_id_number || studentDoc.id.substring(0, 8).toUpperCase()}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
      };
      
      certificateUrl = await generateCertificate(certificateData);
      console.log('[Scores] Certificate generated successfully:', certificateUrl);
      
      // Send certificate email
      if (studentDoc.userId && studentDoc.userId.email) {
        await sendCertificateReadyEmail(studentDoc.userId.email, studentDoc.userId.full_name);
      }
    } catch (certError) {
      console.error('[Scores] Certificate generation failed but continuing with result publishing:', certError);
      certificateUrl = null;
    }
    
    // Insert or update final result with CORRECT schema fields
    // Note: scores JSONB removed - redundant with supervisor_scores table
    const { data: updatedResultDoc, error: resultError } = await supabase
      .from('final_results')
      .upsert({
        student_id: studentId,
        overall_score: overallScore, // NUMERIC - average of all 4 department scores
        best_department: bestDepartment, // department_name ENUM - highest scoring department
        department_feedback: departmentFeedback || [], // JSONB array - feedback from departments
        hr_general_feedback: hrGeneralFeedback || null, // TEXT - HR's general feedback text
        badges: badges, // JSONB array - earned badges
        is_published: true, // BOOLEAN - mark as published by HR
        certificate_url: certificateUrl, // TEXT - certificate file path or URL
        published_at: new Date().toISOString() // TIMESTAMPTZ - publication timestamp
      }, {
        onConflict: 'student_id'
      })
      .select()
      .single();
    
    if (resultError) {
      console.error('Error upserting final result:', resultError);
      return res.status(500).json({ message: "Could not publish final internship results" });
    }
    
    // ========================================================================
    // COLLEGE-BASED WORKFLOW BRANCHING
    // ========================================================================
    // Determine visibility and notification routing based on student's college
    const collegeName = studentDoc.college_name?.trim() || '';
    const requiresCollegeApproval = 
      collegeName === 'Hawassa Polytechnic College' || 
      collegeName === 'Selam College';
    
    let responseMessage = '';
    
    if (requiresCollegeApproval && studentDoc.college_manager_id) {
      // Path A: Hawassa/Selam student - notify college manager, NOT student
      console.log('[POST /results/:studentId] College approval required - notifying college manager');
      
      // Get college manager details
      const { data: collegeManager, error: cmError } = await supabase
        .from('users')
        .select('id, full_name, email')
        .eq('id', studentDoc.college_manager_id)
        .single();
      
      if (!cmError && collegeManager) {
        // Notify college manager about new result ready for review
        try {
          await createNotification(
            collegeManager.id,
            'New Result Pending Review',
            `Final result for ${studentDoc.userId.full_name} is ready for your review and approval.`,
            `/college-manager/students/${studentId}/result`,
            'result'
          );
          console.log('[POST /results/:studentId] College manager notified:', collegeManager.full_name);
        } catch (notifErr) {
          console.error('Failed to notify college manager:', notifErr);
        }
        
        // Response indicates college manager review required
        responseMessage = `Result submitted — awaiting review and publish by ${collegeManager.full_name}`;
      } else {
        // Fallback if college manager not found
        console.warn('[POST /results/:studentId] College manager not found for student:', studentId);
        responseMessage = 'Result submitted — awaiting review and publish by college manager';
      }
      
    } else {
      // Path B: No college, or college not Hawassa/Selam - immediate visibility
      console.log('[POST /results/:studentId] No college approval required - notifying student directly');
      
      // Notify student directly
      if (studentDoc.userId) {
        try {
          await createNotification(
            studentDoc.userId.id,
            'Result Published',
            'Your internship result has been published. You can now view your scores and download your certificate.',
            '/student/results',
            'result'
          );
          console.log('[POST /results/:studentId] Student notified:', studentDoc.userId.full_name);
        } catch (notifErr) {
          console.error('Failed to notify student:', notifErr);
        }
      }
      
      // Send result email to student
      if (studentDoc.userId && studentDoc.userId.email) {
        try {
          await sendResultEmail(studentDoc.userId.email, studentDoc.userId.full_name);
        } catch (emailErr) {
          console.error('Failed to send result email:', emailErr);
        }
      }
      
      // Response indicates immediate visibility
      responseMessage = 'Result published — visible to student immediately';
    }
    
    return res.status(200).json({
      message: responseMessage,
      result: toCamelCase(updatedResultDoc),
      requiresCollegeApproval: requiresCollegeApproval
    });
    
  } catch (err) {
    console.error('Error publishing final results block:', err);
    return res.status(500).json({ message: "Could not publish final internship results" });
  }
});

module.exports = router;
