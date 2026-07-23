// ============================================================================
// STATISTICS ROUTES - SUPABASE VERSION
// ============================================================================
// Handles dashboard statistics and analytics for HR
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// ============================================================================
// GET /api/statistics/overview - Get HR dashboard overview statistics
// ============================================================================
router.get('/overview', protect, requireRole('hr'), async (req, res) => {
  try {
    // Count total students
    const { count: totalStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true });
    
    // Count active students
    const { count: activeStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'approved');
    
    // Count pending students
    const { count: pendingStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');
    
    // Count rejected students
    const { count: rejectedStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'rejected');
    
    // Calculate first day of current month
    const firstDayOfMonth = new Date();
    firstDayOfMonth.setDate(1);
    firstDayOfMonth.setHours(0, 0, 0, 0);
    
    // Count this month's students
    const { count: thisMonthStudents } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', firstDayOfMonth.toISOString());
    
    // Get per-department counts (Note: Supabase doesn't support $group like MongoDB)
    // We'll manually aggregate on the client side
    const { data: approvedStudents } = await supabase
      .from('students')
      .select('current_department')
      .eq('status', 'approved');
    
    const perDepartment = {};
    (approvedStudents || []).forEach(student => {
      const dept = student.current_department;
      if (dept) {
        perDepartment[dept] = (perDepartment[dept] || 0) + 1;
      }
    });
    
    const perDepartmentArray = Object.keys(perDepartment).map(dept => ({
      _id: dept,
      count: perDepartment[dept]
    }));
    
    // Calculate overall average from published results
    const { data: publishedResults } = await supabase
      .from('final_results')
      .select('overall_score')
      .not('published_at', 'is', null);
    
    let overallAverage = 0;
    if (publishedResults && publishedResults.length > 0) {
      const sumOfScores = publishedResults.reduce((sum, res) => sum + (Number(res.overall_score) || 0), 0);
      overallAverage = Number((sumOfScores / publishedResults.length).toFixed(1));
    }
    
    return res.status(200).json({
      totalStudents: totalStudents || 0,
      activeStudents: activeStudents || 0,
      pendingStudents: pendingStudents || 0,
      rejectedStudents: rejectedStudents || 0,
      thisMonthStudents: thisMonthStudents || 0,
      perDepartment: perDepartmentArray,
      overallAverage: overallAverage
    });
    
  } catch (err) {
    console.error('Error calculating overall metrics:', err);
    return res.status(500).json({ message: 'could not compute overview statistics' });
  }
});

// ============================================================================
// GET /api/statistics/scores - Get department score averages
// ============================================================================
router.get('/scores', protect, requireRole('hr'), async (req, res) => {
  try {
    // Get all scores (Supabase doesn't support MongoDB-style aggregation)
    const { data: scores } = await supabase
      .from('supervisor_scores')
      .select('department, score');
    
    // Manually aggregate by department
    const departmentTotals = {};
    const departmentCounts = {};
    
    (scores || []).forEach(score => {
      const dept = score.department;
      const scoreValue = Number(score.score);
      
      if (!departmentTotals[dept]) {
        departmentTotals[dept] = 0;
        departmentCounts[dept] = 0;
      }
      
      departmentTotals[dept] += scoreValue;
      departmentCounts[dept] += 1;
    });
    
    const departmentScores = Object.keys(departmentTotals).map(dept => ({
      department: dept,
      averageScore: Number((departmentTotals[dept] / departmentCounts[dept]).toFixed(1))
    }));
    
    return res.status(200).json(departmentScores);
    
  } catch (err) {
    console.error('Error fetching scores aggregations:', err);
    return res.status(500).json({ message: 'failed to resolve scores per department' });
  }
});

// ============================================================================
// GET /api/statistics/monthly - Get monthly registration data
// ============================================================================
router.get('/monthly', protect, requireRole('hr'), async (req, res) => {
  try {
    // Get all students with created_at
    const { data: students } = await supabase
      .from('students')
      .select('created_at')
      .order('created_at', { ascending: true });
    
    // Manually group by year and month
    const monthlyGroups = {};
    
    (students || []).forEach(student => {
      const date = new Date(student.created_at);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const key = `${year}-${month}`;
      
      if (!monthlyGroups[key]) {
        monthlyGroups[key] = { year, month, count: 0 };
      }
      monthlyGroups[key].count += 1;
    });
    
    // Convert to array and sort
    const monthlyData = Object.values(monthlyGroups)
      .sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        return a.month - b.month;
      })
      .slice(-12); // Last 12 months
    
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    
    const formattedMonthlyData = monthlyData.map(item => ({
      month: `${monthNames[item.month - 1]} ${item.year}`,
      count: item.count
    }));
    
    return res.status(200).json(formattedMonthlyData);
    
  } catch (err) {
    console.error('Error aggregating monthly registration data:', err);
    return res.status(500).json({ message: 'could not compute monthly analytics' });
  }
});

// ============================================================================
// GET /api/statistics/top-students - Get top 3 performing students
// ============================================================================
router.get('/top-students', protect, requireRole('hr'), async (req, res) => {
  try {
    // Get top 3 published results
    const { data: topResults } = await supabase
      .from('final_results')
      .select(`
        *,
        studentId:students!final_results_student_id_fkey(
          id,
          university_name,
          userId:users!students_user_id_fkey(id, full_name)
        )
      `)
      .not('published_at', 'is', null)
      .order('overall_score', { ascending: false })
      .limit(3);
    
    const topStudentsFormatted = (topResults || []).map((resDoc, index) => {
      const studentDoc = resDoc.studentId;
      let studentName = 'Academic Intern';
      
      if (studentDoc && studentDoc.userId) {
        studentName = studentDoc.userId.full_name || 'Academic Intern';
      }
      
      // Extract best department from scores JSONB
      let bestDepartment = 'N/A';
      if (resDoc.scores) {
        const scoresObj = resDoc.scores;
        const entries = Object.entries(scoresObj);
        if (entries.length > 0) {
          const sorted = entries.sort((a, b) => Number(b[1]) - Number(a[1]));
          bestDepartment = sorted[0][0].replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        }
      }
      
      return {
        rank: index + 1,
        studentName: studentName,
        universityName: studentDoc ? studentDoc.university_name : 'University',
        overallScore: Number(resDoc.overall_score),
        bestDepartment: bestDepartment
      };
    });
    
    return res.status(200).json(topStudentsFormatted);
    
  } catch (err) {
    console.error('Error fetching leaderboard performance list:', err);
    return res.status(500).json({ message: 'failed to resolve student leaderboard statistics' });
  }
});

module.exports = router;
