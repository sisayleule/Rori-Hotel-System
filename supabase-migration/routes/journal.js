// ============================================================================
// JOURNAL ROUTES - SUPABASE VERSION
// ============================================================================
// Handles student journal entries
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// ============================================================================
// POST /api/journal - Create new journal entry (Student only)
// ============================================================================
router.post('/', protect, async (req, res) => {
  try {
    const { title, content, department, mood, date } = req.body;
    const userId = req.user.userId;
    
    console.log('[Journal POST] Received request from userId:', userId);
    console.log('[Journal POST] Request body:', { title, content, department, mood, date, dateType: typeof date });
    
    // Validate required fields
    if (!title || !content || !date) {
      console.log('[Journal POST] Validation failed - missing fields');
      return res.status(400).json({ message: 'Title, content, and date are required' });
    }
    
    // Get student record
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id, current_department')
      .eq('user_id', userId)
      .single();
    
    if (studentError || !student) {
      console.error('[Journal POST] Student lookup error:', studentError);
      return res.status(404).json({ message: 'Student profile not found' });
    }
    
    console.log('[Journal POST] Found student:', student.id, 'current_department:', student.current_department);
    
    // Prepare insert data
    const insertData = {
      student_id: student.id,
      entry_date: date,
      title: title,
      content: content,
      department: department || student.current_department || '',
      mood: mood || 'okay'
    };
    
    console.log('[Journal POST] Attempting insert with data:', insertData);
    
    // Create journal entry
    const { data: newJournal, error: insertError } = await supabase
      .from('journal_entries')
      .insert(insertData)
      .select()
      .single();
    
    if (insertError) {
      console.error('[Journal POST] Insert error:', insertError);
      console.error('[Journal POST] Insert error details:', JSON.stringify(insertError, null, 2));
      return res.status(500).json({ message: 'Server error creating journal entry', error: insertError.message });
    }
    
    console.log('[Journal POST] New entry created successfully:', newJournal.id, 'for student:', student.id);
    
    return res.status(201).json({
      message: 'Journal entry created successfully',
      journal: toCamelCase(newJournal)
    });
    
  } catch (error) {
    console.error('[Journal POST] Caught exception:', error.message);
    console.error('[Journal POST] Full error object:', JSON.stringify(error, null, 2));
    console.error('[Journal POST] Stack trace:', error.stack);
    console.error('[Journal POST] Error details:', {
      name: error.name,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint
    });
    return res.status(500).json({ message: 'Server error creating journal entry' });
  }
});

// ============================================================================
// GET /api/journal/my-entries - Get student's own journal entries
// ============================================================================
router.get('/my-entries', protect, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get student record
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id')
      .eq('user_id', userId)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }
    
    // Get all journal entries for this student
    const { data: journals, error: journalsError } = await supabase
      .from('journal_entries')
      .select('*')
      .eq('student_id', student.id)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false });
    
    if (journalsError) {
      console.error('[Journal] Error retrieving entries:', journalsError);
      return res.status(500).json({ message: 'Server error retrieving journal entries' });
    }
    
    console.log('[Journal] Retrieved', journals ? journals.length : 0, 'entries for student:', student.id);
    return res.status(200).json({ journals: journals ? journals.map(j => toCamelCase(j)) : [] });
    
  } catch (error) {
    console.error('[Journal] Error retrieving entries:', error.message);
    return res.status(500).json({ message: 'Server error retrieving journal entries' });
  }
});

// ============================================================================
// GET /api/journal/student/:studentId - Get student's journals (HR only)
// ============================================================================
router.get('/student/:studentId', protect, async (req, res) => {
  try {
    const { studentId } = req.params;
    const userRole = req.user.role;
    
    // MANUAL AUTHORIZATION - Only HR can view student journals
    if (userRole !== 'hr') {
      return res.status(403).json({ message: 'Only HR can view student journal entries' });
    }
    
    // Get journal entries for specified student
    const { data: journals, error: journalsError } = await supabase
      .from('journal_entries')
      .select('*')
      .eq('student_id', studentId)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false });
    
    if (journalsError) {
      console.error('[Journal] Error retrieving student entries:', journalsError);
      return res.status(500).json({ message: 'Server error retrieving journal entries' });
    }
    
    console.log('[Journal] HR retrieved', journals ? journals.length : 0, 'entries for student:', studentId);
    return res.status(200).json({ journals: journals ? journals.map(j => toCamelCase(j)) : [] });
    
  } catch (error) {
    console.error('[Journal] Error retrieving student entries:', error.message);
    return res.status(500).json({ message: 'Server error retrieving journal entries' });
  }
});

// ============================================================================
// DELETE /api/journal/:entryId - Delete journal entry (Student only, own entries)
// ============================================================================
router.delete('/:entryId', protect, async (req, res) => {
  try {
    const { entryId } = req.params;
    const userId = req.user.userId;
    
    // Get journal entry to check ownership
    const { data: journal, error: journalError } = await supabase
      .from('journal_entries')
      .select('student_id')
      .eq('id', entryId)
      .single();
    
    if (journalError || !journal) {
      return res.status(404).json({ message: 'Journal entry not found' });
    }
    
    // Get student record for ownership verification
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id')
      .eq('user_id', userId)
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }
    
    // MANUAL AUTHORIZATION - Verify ownership
    if (journal.student_id !== student.id) {
      return res.status(403).json({ message: 'You can only delete your own journal entries' });
    }
    
    // Delete the journal entry
    const { error: deleteError } = await supabase
      .from('journal_entries')
      .delete()
      .eq('id', entryId);
    
    if (deleteError) {
      console.error('[Journal] Error deleting entry:', deleteError);
      return res.status(500).json({ message: 'Server error deleting journal entry' });
    }
    
    console.log('[Journal] Entry deleted:', entryId, 'by student:', student.id);
    
    return res.status(200).json({ message: 'Journal entry deleted successfully' });
    
  } catch (error) {
    console.error('[Journal] Error deleting entry:', error.message);
    return res.status(500).json({ message: 'Server error deleting journal entry' });
  }
});

module.exports = router;
