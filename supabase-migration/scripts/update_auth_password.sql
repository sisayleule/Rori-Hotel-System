-- ============================================================================
-- Helper function to update auth.users encrypted_password
-- This is needed for migrating bcrypt hashes from MongoDB
-- ============================================================================

CREATE OR REPLACE FUNCTION update_auth_password(
  user_id uuid,
  bcrypt_hash text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER -- Run with elevated privileges
AS $$
BEGIN
  -- Update the encrypted_password in auth.users
  UPDATE auth.users
  SET encrypted_password = bcrypt_hash
  WHERE id = user_id;
END;
$$;

-- Grant execute permission to service role
GRANT EXECUTE ON FUNCTION update_auth_password(uuid, text) TO service_role;
