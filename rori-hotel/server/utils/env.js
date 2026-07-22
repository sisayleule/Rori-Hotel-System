// Environment variable validation and helper utilities.

/**
 * Get a required environment variable or throw error if missing.
 * @param {string} key - Environment variable name
 * @returns {string} - Environment variable value
 */
function getRequiredEnv(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

/**
 * Validate all required environment variables are set in production.
 * Fails fast on startup if required vars are missing.
 */
function validateEnv() {
  // Only validate in production to allow flexible local development
  if (process.env.NODE_ENV === 'production') {
    const requiredVars = [
      'JWT_SECRET',
      'MONGODB_URI',
      'EMAIL_USER',
      'EMAIL_PASS'
    ];

    const missing = [];
    for (const varName of requiredVars) {
      if (!process.env[varName]) {
        missing.push(varName);
      }
    }

    if (missing.length > 0) {
      console.error('[ENV ERROR] Missing required environment variables:', missing.join(', '));
      console.error('[ENV ERROR] Server cannot start without these variables in production');
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    console.log('[ENV] All required environment variables validated successfully');
  } else {
    console.log('[ENV] Running in development mode - skipping strict validation');
  }
}

/**
 * Check if default users should be seeded based on environment.
 * @returns {boolean}
 */
function shouldSeedDefaultUsers() {
  // In production, only seed if explicitly enabled
  if (process.env.NODE_ENV === 'production') {
    return process.env.SEED_DEFAULT_USERS === 'true';
  }
  // In development, always seed for convenience
  return true;
}

module.exports = {
  getRequiredEnv,
  validateEnv,
  shouldSeedDefaultUsers
};
