-- Check student rotation status for debugging
-- Student ID: 4beaa7c9-6f6d-4529-9f45-ba9321b2731f

SELECT 
  id,
  current_department,
  completed_departments,
  department_rotation_order,
  end_date,
  status,
  is_approved_for_grading
FROM students 
WHERE id = '4beaa7c9-6f6d-4529-9f45-ba9321b2731f';
