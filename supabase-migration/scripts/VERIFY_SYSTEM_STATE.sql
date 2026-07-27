-- ============================================================================
-- SYSTEM STATE VERIFICATION QUERIES
-- ============================================================================
-- Use these queries in Supabase SQL Editor to verify system state during testing
-- ============================================================================

-- ============================================================================
-- 1. CHECK RLS STATUS ON ALL TABLES
-- ============================================================================
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;

-- Expected: All tables should have rls_enabled = true

-- ============================================================================
-- 2. VERIFY SECURITY DEFINER FUNCTION EXISTS
-- ============================================================================
SELECT 
  proname as function_name,
  prosecdef as is_security_definer,
  proowner::regrole as owner
FROM pg_proc 
WHERE proname = 'insert_user_registration';

-- Expected: prosecdef = true, owner = postgres

-- ============================================================================
-- 3. CHECK ALL USERS BY ROLE
-- ============================================================================
SELECT 
  role,
  COUNT(*) as count,
  array_agg(email ORDER BY email) as emails
FROM users
GROUP BY role
ORDER BY role;

-- Expected roles: hr, college_manager, student, supervisor (if exists)

-- ============================================================================
-- 4. CHECK COLLEGE MANAGERS AND THEIR COLLEGES
-- ============================================================================
SELECT 
  id,
  full_name,
  email,
  college_name,
  created_at
FROM users
WHERE role = 'college_manager'
ORDER BY college_name;

-- Expected: 
-- - poly@hawassacollege.edu.et with college_name = 'Hawassa Polytechnic College'
-- - manager@selamcollege.edu.et with college_name = 'Selam College'

-- ============================================================================
-- 5. CHECK STUDENTS WITH COLLEGE MANAGER LINKING
-- ============================================================================
SELECT 
  s.id as student_id,
  u.email as student_email,
  u.full_name as student_name,
  s.university_name,
  s.college_name,
  s.college_manager_id,
  cm.email as college_manager_email,
  cm.full_name as college_manager_name,
  s.status,
  s.created_at
FROM students s
JOIN users u ON s.user_id = u.id
LEFT JOIN users cm ON s.college_manager_id = cm.id
ORDER BY s.created_at DESC;

-- Expected: 
-- - Students with 'Hawassa Polytechnic College' should link to poly@hawassacollege.edu.et
-- - Students with 'Selam College' should link to manager@selamcollege.edu.et
-- - Students with other universities should have college_manager_id = NULL

-- ============================================================================
-- 6. CHECK RECENT REGISTRATIONS (Last 24 hours)
-- ============================================================================
SELECT 
  u.email,
  u.full_name,
  u.role,
  u.college_name,
  s.university_name,
  s.college_manager_id IS NOT NULL as is_college_linked,
  u.created_at
FROM users u
LEFT JOIN students s ON u.id = s.user_id
WHERE u.created_at > NOW() - INTERVAL '24 hours'
ORDER BY u.created_at DESC;

-- Use this to verify new registrations during testing

-- ============================================================================
-- 7. CHECK NOTIFICATIONS BY RECIPIENT
-- ============================================================================
SELECT 
  u.email as recipient_email,
  u.role as recipient_role,
  n.title,
  n.message,
  n.is_read,
  n.created_at
FROM notifications n
JOIN users u ON n.user_id = u.id
WHERE n.created_at > NOW() - INTERVAL '24 hours'
ORDER BY n.created_at DESC;

-- Use this to verify notifications are sent correctly during testing

-- ============================================================================
-- 8. CHECK FINAL RESULTS PUBLICATION STATUS
-- ============================================================================
SELECT 
  s.id as student_id,
  u.email as student_email,
  s.college_name,
  fr.overall_percentage,
  fr.final_grade,
  fr.published_to_college_manager,
  fr.published_to_student,
  fr.college_manager_published_at,
  fr.student_published_at,
  fr.created_at
FROM final_results fr
JOIN students s ON fr.student_id = s.id
JOIN users u ON s.user_id = u.id
ORDER BY fr.created_at DESC;

-- Expected for dual-gate students:
-- 1. HR publishes: published_to_college_manager = true, published_to_student = false
-- 2. College manager publishes: both = true

-- Expected for direct students:
-- HR publishes: published_to_student = true immediately

-- ============================================================================
-- 9. CHECK ATTENDANCE RECORDS
-- ============================================================================
SELECT 
  u.email as student_email,
  a.check_in_time,
  a.check_out_time,
  a.date,
  a.status,
  a.created_at
FROM attendances a
JOIN students s ON a.student_id = s.id
JOIN users u ON s.user_id = u.id
ORDER BY a.date DESC, a.check_in_time DESC
LIMIT 20;

-- ============================================================================
-- 10. CHECK JOURNALS
-- ============================================================================
SELECT 
  u.email as student_email,
  j.date,
  j.content,
  j.tasks_completed,
  j.created_at
FROM journals j
JOIN students s ON j.student_id = s.id
JOIN users u ON s.user_id = u.id
ORDER BY j.date DESC
LIMIT 20;

-- ============================================================================
-- 11. CHECK SUPERVISOR SCORES
-- ============================================================================
SELECT 
  u.email as student_email,
  ss.professionalism_score,
  ss.punctuality_score,
  ss.teamwork_score,
  ss.technical_skills_score,
  ss.communication_score,
  ss.overall_score,
  ss.comments,
  ss.created_at
FROM supervisor_scores ss
JOIN students s ON ss.student_id = s.id
JOIN users u ON s.user_id = u.id
ORDER BY ss.created_at DESC;

-- ============================================================================
-- 12. CHECK STUDENT FEEDBACKS
-- ============================================================================
SELECT 
  u.email as student_email,
  sf.overall_rating,
  sf.supervisor_rating,
  sf.training_quality_rating,
  sf.facilities_rating,
  sf.would_recommend,
  sf.comments,
  sf.created_at
FROM student_feedbacks sf
JOIN students s ON sf.student_id = s.id
JOIN users u ON s.user_id = u.id
ORDER BY sf.created_at DESC;

-- ============================================================================
-- 13. CHECK MESSAGES
-- ============================================================================
SELECT 
  sender.email as sender_email,
  sender.role as sender_role,
  receiver.email as receiver_email,
  receiver.role as receiver_role,
  m.subject,
  m.content,
  m.is_read,
  m.created_at
FROM messages m
JOIN users sender ON m.sender_id = sender.id
JOIN users receiver ON m.receiver_id = receiver.id
ORDER BY m.created_at DESC
LIMIT 20;

-- ============================================================================
-- 14. CHECK QR TOKENS
-- ============================================================================
SELECT 
  u.email as student_email,
  qr.token,
  qr.expires_at,
  qr.is_used,
  qr.used_at,
  qr.created_at
FROM qr_tokens qr
JOIN students s ON qr.student_id = s.id
JOIN users u ON s.user_id = u.id
ORDER BY qr.created_at DESC
LIMIT 20;

-- ============================================================================
-- 15. VERIFY DUAL-GATE LOGIC FOR SPECIFIC STUDENT
-- ============================================================================
-- Replace 'student@email.com' with actual student email to test

SELECT 
  u.email as student_email,
  u.full_name,
  s.college_name,
  s.college_manager_id IS NOT NULL as has_college_manager,
  cm.email as college_manager_email,
  CASE 
    WHEN s.college_name IN ('Hawassa Polytechnic College', 'Selam College') THEN 'Dual-Gate (HR → College Manager → Student)'
    ELSE 'Direct (HR → Student)'
  END as publication_path,
  s.status
FROM users u
JOIN students s ON u.id = s.user_id
LEFT JOIN users cm ON s.college_manager_id = cm.id
WHERE u.email = 'test3@email.com';

-- ============================================================================
-- 16. COUNT RECORDS BY TABLE
-- ============================================================================
SELECT 
  'users' as table_name, COUNT(*) as count FROM users
UNION ALL
SELECT 'students', COUNT(*) FROM students
UNION ALL
SELECT 'attendances', COUNT(*) FROM attendances
UNION ALL
SELECT 'journals', COUNT(*) FROM journals
UNION ALL
SELECT 'supervisor_scores', COUNT(*) FROM supervisor_scores
UNION ALL
SELECT 'student_feedbacks', COUNT(*) FROM student_feedbacks
UNION ALL
SELECT 'final_results', COUNT(*) FROM final_results
UNION ALL
SELECT 'qr_tokens', COUNT(*) FROM qr_tokens
UNION ALL
SELECT 'notifications', COUNT(*) FROM notifications
UNION ALL
SELECT 'messages', COUNT(*) FROM messages
ORDER BY table_name;

-- ============================================================================
-- 17. CHECK FOR ORPHANED RECORDS
-- ============================================================================

-- Students without users
SELECT 'Students without users' as issue, COUNT(*) as count
FROM students s
LEFT JOIN users u ON s.user_id = u.id
WHERE u.id IS NULL;

-- Attendances without students
SELECT 'Attendances without students' as issue, COUNT(*) as count
FROM attendances a
LEFT JOIN students s ON a.student_id = s.id
WHERE s.id IS NULL;

-- Final results without students
SELECT 'Final results without students' as issue, COUNT(*) as count
FROM final_results fr
LEFT JOIN students s ON fr.student_id = s.id
WHERE s.id IS NULL;

-- Expected: All counts should be 0

-- ============================================================================
-- 18. CHECK PASSWORD HASH FORMAT
-- ============================================================================
SELECT 
  email,
  role,
  password_hash LIKE '$2a$%' OR password_hash LIKE '$2b$%' as is_bcrypt_hash,
  LENGTH(password_hash) as hash_length,
  created_at
FROM users
ORDER BY created_at DESC
LIMIT 10;

-- Expected: is_bcrypt_hash = true, hash_length = 60

-- ============================================================================
-- 19. CHECK UPDATED_AT TRIGGER FUNCTIONALITY
-- ============================================================================
-- Run an update on a test record, then check if updated_at changed
-- Example:
-- UPDATE users SET full_name = full_name WHERE email = 'test@example.com';

SELECT 
  email,
  full_name,
  created_at,
  updated_at,
  updated_at > created_at as was_updated
FROM users
WHERE email = 'test@example.com';

-- Expected: If record was updated, was_updated = true

-- ============================================================================
-- 20. CHECK COLLEGE MANAGER DASHBOARD STATS (Matching API Endpoint)
-- ============================================================================
-- Replace 'Hawassa Polytechnic College' with the college name to test

-- Total students under college
SELECT COUNT(*) as total_students
FROM students
WHERE college_name = 'Hawassa Polytechnic College';

-- Pending review (published to college manager but not to student)
SELECT COUNT(*) as pending_review
FROM students s
JOIN final_results fr ON s.id = fr.student_id
WHERE s.college_name = 'Hawassa Polytechnic College'
  AND fr.published_to_college_manager = true
  AND fr.published_to_student = false;

-- Published (published to student)
SELECT COUNT(*) as published
FROM students s
JOIN final_results fr ON s.id = fr.student_id
WHERE s.college_name = 'Hawassa Polytechnic College'
  AND fr.published_to_student = true;

-- Average final score
SELECT AVG(fr.overall_percentage) as avg_final_score
FROM final_results fr
JOIN students s ON fr.student_id = s.id
WHERE s.college_name = 'Hawassa Polytechnic College';

-- ============================================================================
-- END OF VERIFICATION QUERIES
-- ============================================================================
