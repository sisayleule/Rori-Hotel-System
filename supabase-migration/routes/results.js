// ============================================================================
// RESULTS ROUTES - SUPABASE VERSION
// ============================================================================
// Handles certificate download and regeneration
// Maintains exact API contract compatibility with MongoDB version
// CRITICAL: Enforces resultPublishedByCollege gate for student visibility
// ============================================================================

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// Import shared utilities from original server
const { generateCertificate } = require('../../rori-hotel/server/utils/certificateGenerator');
const { calculateBadges } = require('../../rori-hotel/server/utils/badgeService');

// ============================================================================
// GET /api/results/:studentId/certificate - Download student certificate
// ============================================================================
router.get('/:studentId/certificate', protect, async (req, res) => {
  try {
    const studentId = req.params.studentId;
    const userId = req.user.userId;
    const userRole = req.user.role;
    
    // Get final result for this student
    const { data: finalResult, error: resultError } = await supabase
      .from('final_results')
      .select('*')
      .eq('student_id', studentId)
      .not('published_at', 'is', null) // Only published results
      .single();
    
    if (resultError || !finalResult) {
      return res.status(404).json({ message: 'No published result found for this student' });
    }
    
    // Get student document to verify ownership
    const { data: studentDoc, error: studentError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(id, full_name, student_id_number)
      `)
      .eq('id', studentId)
      .single();
    
    if (studentError || !studentDoc) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    // MANUAL AUTHORIZATION - Students can only download their own certificate
    if (userRole === 'student') {
      const studentUserId = studentDoc.userId.id;
      if (studentUserId !== userId) {
        return res.status(403).json({ message: 'You can only download your own certificate' });
      }
      
      // CRITICAL GATE: resultPublishedByCollege check for students with college
      if (studentDoc.college_name && !studentDoc.result_published_by_college) {
        return res.status(403).json({ 
          message: 'Your result has not been published by your college manager yet' 
        });
      }
    } else if (userRole !== 'hr') {
      return res.status(403).json({ message: 'Only students and HR can download certificates' });
    }
    
    // Check if certificate URL exists
    if (!finalResult.certificate_path) {
      console.error('[Results] No certificate URL in database for student:', studentId);
      return res.status(404).json({ 
        message: 'Certificate not yet generated. Please ask HR to republish your result to generate the certificate.' 
      });
    }
    
    // Construct file path
    let certificatePath;
    if (path.isAbsolute(finalResult.certificate_path)) {
      certificatePath = finalResult.certificate_path;
    } else {
      certificatePath = path.join(__dirname, '..', '..', 'rori-hotel', 'server', finalResult.certificate_path);
    }
    
    console.log('[Results] Certificate path to check:', certificatePath);
    
    // Check if file exists
    if (!fs.existsSync(certificatePath)) {
      console.error('[Results] Certificate file not found at path:', certificatePath);
      console.error('[Results] Certificate URL in database:', finalResult.certificate_path);
      return res.status(404).json({ 
        message: 'Certificate file not found on server. The certificate may not have been generated yet. Please ask HR to republish your result.' 
      });
    }
    
    console.log('[Results] Certificate file found! Preparing to send...');
    
    // Create download filename
    const studentName = studentDoc.userId.full_name.replace(/\s+/g, '-');
    const downloadFilename = `Certificate-${studentName}.pdf`;
    
    // Send file
    res.download(certificatePath, downloadFilename, (err) => {
      if (err) {
        console.error('[Results] Error sending certificate file:', err);
        if (!res.headersSent) {
          return res.status(500).json({ message: 'Error downloading certificate' });
        }
      }
      console.log('[Results] Certificate downloaded successfully for student:', studentId);
    });
    
  } catch (err) {
    console.error('[Results] Error in certificate download route:', err);
    return res.status(500).json({ message: 'Server error while downloading certificate' });
  }
});

// ============================================================================
// POST /api/results/:studentId/regenerate-certificate - Regenerate certificate (HR only)
// ============================================================================
router.post('/:studentId/regenerate-certificate', protect, requireRole('hr'), async (req, res) => {
  try {
    const studentId = req.params.studentId;
    
    // Get final result
    const { data: finalResult, error: resultError } = await supabase
      .from('final_results')
      .select('*')
      .eq('student_id', studentId)
      .not('published_at', 'is', null)
      .single();
    
    if (resultError || !finalResult) {
      return res.status(404).json({ message: 'No published result found for this student' });
    }
    
    // Get student document
    const { data: studentDoc, error: studentError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(id, full_name, email, student_id_number)
      `)
      .eq('id', studentId)
      .single();
    
    if (studentError || !studentDoc) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    // Get all supervisor scores
    const { data: scores } = await supabase
      .from('supervisor_scores')
      .select('*')
      .eq('student_id', studentId);
    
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
    const departmentScores = scores ? scores.map(score => ({
      department: score.department,
      score: Number(score.score)
    })) : [];
    
    // Calculate overall score from JSONB scores object
    const scoresObject = finalResult.scores || {};
    const scoreValues = Object.values(scoresObject);
    const overallScore = scoreValues.length > 0 
      ? Number((scoreValues.reduce((a, b) => a + Number(b), 0) / scoreValues.length).toFixed(1))
      : 0;
    
    // Find best department
    let bestDepartment = 'N/A';
    if (departmentScores.length > 0) {
      const sorted = [...departmentScores].sort((a, b) => b.score - a.score);
      bestDepartment = sorted[0].department;
    }
    
    // Recalculate badges
    const badges = calculateBadges({
      overallScore: overallScore,
      departmentScores: departmentScores,
      journalCount: journalCount || 0,
      feedbackCount: feedbackCount || 0,
      completedDepartments: studentDoc.completed_departments || []
    });
    
    // Prepare certificate data
    const certificateData = {
      studentName: studentDoc.userId.full_name,
      universityName: studentDoc.university_name || 'University',
      studentIdNumber: studentDoc.userId.student_id_number || studentDoc.id.substring(0, 8).toUpperCase(),
      internshipPeriod: {
        startDate: studentDoc.start_date ? new Date(studentDoc.start_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A',
        endDate: studentDoc.end_date ? new Date(studentDoc.end_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'
      },
      overallScore: overallScore,
      bestDepartment: bestDepartment,
      departmentScores: departmentScores,
      hrFeedback: (finalResult.department_feedback && finalResult.department_feedback.length > 0) 
        ? finalResult.department_feedback[0].feedback || 'Completed internship successfully.'
        : 'Completed internship successfully.',
      badges: badges,
      generatedDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      certificateId: `CERT-${studentDoc.userId.student_id_number || studentDoc.id.substring(0, 8).toUpperCase()}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
    };
    
    // Generate new certificate
    const newCertificateUrl = await generateCertificate(certificateData);
    
    // Update final result with new certificate and badges
    const { error: updateError } = await supabase
      .from('final_results')
      .update({
        certificate_path: newCertificateUrl,
        certificate_generated: true,
        badges: badges
      })
      .eq('student_id', studentId);
    
    if (updateError) {
      console.error('[Results] Error updating result with new certificate:', updateError);
      return res.status(500).json({ message: 'Error updating result with new certificate' });
    }
    
    console.log('[Results] Certificate regenerated successfully for student:', studentId);
    
    return res.status(200).json({
      message: 'Certificate regenerated successfully',
      certificateUrl: newCertificateUrl
    });
    
  } catch (err) {
    console.error('[Results] Error regenerating certificate:', err);
    return res.status(500).json({ message: 'Server error while regenerating certificate' });
  }
});

module.exports = router;
