// Import express router for creating route handlers.
const express = require('express');
const router = express.Router();
// Import authentication middleware to protect routes.
const { protect } = require('../middleware/authMiddleware');
// Import Student model to query student data.
const Student = require('../models/Student');
// Import User model to query user data.
const User = require('../models/User');

// Middleware to check if user is a college manager
const requireCollegeManager = (req, res, next) => {
  if (req.user.role !== 'college_manager') {
    return res.status(403).json({ message: 'Access denied. College manager role required.' });
  }
  next();
};

// GET /api/college-manager/statistics - Get statistics for college manager's students
router.get('/statistics', protect, requireCollegeManager, async (req, res) => {
  try {
    const collegeManagerId = req.user.id || req.user.userId;
    
    // Get all students linked to this college manager
    const students = await Student.find({ collegeManagerId }).populate('userId', 'fullName email');
    
    // Calculate statistics
    const totalStudents = students.length;
    const approvedStudents = students.filter(s => s.status === 'approved').length;
    const pendingStudents = students.filter(s => s.status === 'pending').length;
    const rejectedStudents = students.filter(s => s.status === 'rejected').length;
    
    // Count students by department
    const departmentCounts = students.reduce((acc, student) => {
      const dept = student.departmentPreference || 'Not Assigned';
      acc[dept] = (acc[dept] || 0) + 1;
      return acc;
    }, {});
    
    res.status(200).json({
      totalStudents,
      approvedStudents,
      pendingStudents,
      rejectedStudents,
      departmentCounts,
      students: students.map(s => ({
        _id: s._id,
        fullName: s.userId?.fullName || 'Unknown',
        email: s.userId?.email || 'Unknown',
        status: s.status,
        departmentPreference: s.departmentPreference,
        universityName: s.universityName,
        studentIdNumber: s.studentIdNumber
      }))
    });
  } catch (err) {
    console.error('[College Manager Statistics] Error:', err);
    res.status(500).json({ message: 'Failed to load statistics' });
  }
});

// GET /api/college-manager/my-students - Get all students for this college manager
router.get('/my-students', protect, requireCollegeManager, async (req, res) => {
  try {
    const collegeManagerId = req.user.id || req.user.userId;
    
    // Find all students linked to this college manager
    const students = await Student.find({ collegeManagerId })
      .populate('userId', 'fullName email profilePhoto')
      .sort({ createdAt: -1 });
    
    // Format response
    const formattedStudents = students.map(student => ({
      _id: student._id,
      userId: student.userId?._id,
      fullName: student.userId?.fullName || 'Unknown',
      email: student.userId?.email || 'Unknown',
      profilePhoto: student.profilePhoto || student.userId?.profilePhoto || '',
      universityName: student.universityName,
      studentIdNumber: student.studentIdNumber,
      departmentPreference: student.departmentPreference,
      collegeName: student.collegeName,
      phoneNumber: student.phoneNumber,
      status: student.status,
      internshipLetter: student.internshipLetter,
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
      isApprovedForGrading: student.isApprovedForGrading || false
    }));
    
    res.status(200).json(formattedStudents);
  } catch (err) {
    console.error('[College Manager My Students] Error:', err);
    res.status(500).json({ message: 'Failed to load students' });
  }
});

// GET /api/college-manager/my-students/:id - Get single student details
router.get('/my-students/:id', protect, requireCollegeManager, async (req, res) => {
  try {
    const collegeManagerId = req.user.id || req.user.userId;
    const studentId = req.params.id;
    
    // Find student and verify they belong to this college manager
    const student = await Student.findOne({ 
      _id: studentId, 
      collegeManagerId 
    }).populate('userId', 'fullName email profilePhoto');
    
    if (!student) {
      return res.status(404).json({ message: 'Student not found or not assigned to your college' });
    }
    
    // Format response
    const formattedStudent = {
      _id: student._id,
      userId: student.userId?._id,
      fullName: student.userId?.fullName || 'Unknown',
      email: student.userId?.email || 'Unknown',
      profilePhoto: student.profilePhoto || student.userId?.profilePhoto || '',
      universityName: student.universityName,
      studentIdNumber: student.studentIdNumber,
      departmentPreference: student.departmentPreference,
      collegeName: student.collegeName,
      phoneNumber: student.phoneNumber,
      status: student.status,
      internshipLetter: student.internshipLetter,
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
      isApprovedForGrading: student.isApprovedForGrading || false
    };
    
    res.status(200).json(formattedStudent);
  } catch (err) {
    console.error('[College Manager Student Details] Error:', err);
    res.status(500).json({ message: 'Failed to load student details' });
  }
});

module.exports = router;
