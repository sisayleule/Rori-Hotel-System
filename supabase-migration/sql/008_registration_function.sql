-- Create a SECURITY DEFINER function to insert users during registration
-- This bypasses RLS because it runs with the privileges of the function owner (postgres)

CREATE OR REPLACE FUNCTION public.insert_user_registration(
  p_id UUID,
  p_full_name TEXT,
  p_email TEXT,
  p_password_hash TEXT,
  p_college_name TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER -- This makes it run with elevated privileges, bypassing RLS
AS $$
BEGIN
  INSERT INTO public.users (
    id,
    full_name,
    email,
    password_hash,
    role,
    college_name,
    profile_photo,
    photo_locked,
    is_banned,
    email_notifications,
    message_alerts,
    application_alerts,
    new_application_alerts,
    score_alerts
  ) VALUES (
    p_id,
    p_full_name,
    p_email,
    p_password_hash,
    'student',
    p_college_name,
    '',
    false,
    false,
    true,
    true,
    true,
    true,
    true
  );
END;
$$;

-- Grant execute permission to authenticated and anon roles
GRANT EXECUTE ON FUNCTION public.insert_user_registration TO authenticated, anon;

-- Verify the function was created
SELECT proname, prosecdef 
FROM pg_proc 
WHERE proname = 'insert_user_registration';
