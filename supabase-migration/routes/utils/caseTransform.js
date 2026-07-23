// ============================================================================
// CASE TRANSFORMATION UTILITIES
// ============================================================================
// Converts between PostgreSQL snake_case and JavaScript camelCase
// Critical for maintaining API contract compatibility while using Postgres conventions
// ============================================================================

/**
 * Convert a snake_case string to camelCase
 * @param {string} str - Snake case string (e.g., "full_name")
 * @returns {string} - Camel case string (e.g., "fullName")
 */
function snakeToCamel(str) {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Convert a camelCase string to snake_case
 * @param {string} str - Camel case string (e.g., "fullName")
 * @returns {string} - Snake case string (e.g., "full_name")
 */
function camelToSnake(str) {
  return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

/**
 * Recursively convert object keys from snake_case to camelCase
 * Used when transforming Supabase query results to API responses
 * 
 * @param {any} obj - Object, array, or primitive to transform
 * @returns {any} - Transformed object with camelCase keys
 * 
 * @example
 * toCamelCase({ full_name: "John", profile_photo: "url" })
 * // Returns: { fullName: "John", profilePhoto: "url" }
 */
function toCamelCase(obj) {
  // Handle null/undefined
  if (obj === null || obj === undefined) {
    return obj;
  }

  // Handle arrays - transform each element recursively
  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item));
  }

  // Handle Date objects - return as-is
  if (obj instanceof Date) {
    return obj;
  }

  // Handle primitives (string, number, boolean) - return as-is
  if (typeof obj !== 'object') {
    return obj;
  }

  // Handle objects - transform keys recursively
  const camelObj = {};
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const camelKey = snakeToCamel(key);
      camelObj[camelKey] = toCamelCase(obj[key]);
    }
  }

  return camelObj;
}

/**
 * Recursively convert object keys from camelCase to snake_case
 * Used when transforming API request bodies to Supabase query parameters
 * 
 * @param {any} obj - Object, array, or primitive to transform
 * @returns {any} - Transformed object with snake_case keys
 * 
 * @example
 * toSnakeCase({ fullName: "John", profilePhoto: "url" })
 * // Returns: { full_name: "John", profile_photo: "url" }
 */
function toSnakeCase(obj) {
  // Handle null/undefined
  if (obj === null || obj === undefined) {
    return obj;
  }

  // Handle arrays - transform each element recursively
  if (Array.isArray(obj)) {
    return obj.map(item => toSnakeCase(item));
  }

  // Handle Date objects - return as-is
  if (obj instanceof Date) {
    return obj;
  }

  // Handle primitives (string, number, boolean) - return as-is
  if (typeof obj !== 'object') {
    return obj;
  }

  // Handle objects - transform keys recursively
  const snakeObj = {};
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const snakeKey = camelToSnake(key);
      snakeObj[snakeKey] = toSnakeCase(obj[key]);
    }
  }

  return snakeObj;
}

/**
 * Transform Supabase notification fields to match MongoDB notification object shape
 * MongoDB stores notifications as nested object: { email: true, message: true, ... }
 * Postgres stores as flat columns: email_notifications, message_alerts, etc.
 * 
 * @param {object} user - User object from Supabase with flat notification fields
 * @returns {object} - Notifications object matching MongoDB shape
 */
function transformNotifications(user) {
  return {
    email: user.email_notifications ?? true,
    message: user.message_alerts ?? true,
    application: user.application_alerts ?? true,
    newApplication: user.new_application_alerts ?? true,
    score: user.score_alerts ?? true
  };
}

/**
 * Transform MongoDB-style notification object to Supabase flat fields
 * Inverse of transformNotifications - used when updating notification preferences
 * 
 * @param {object} notifications - Nested notifications object from request body
 * @returns {object} - Flat object with snake_case fields for Supabase
 */
function transformNotificationsToDb(notifications) {
  const result = {};
  
  if (notifications.email !== undefined) {
    result.email_notifications = notifications.email;
  }
  if (notifications.message !== undefined) {
    result.message_alerts = notifications.message;
  }
  if (notifications.application !== undefined) {
    result.application_alerts = notifications.application;
  }
  if (notifications.newApplication !== undefined) {
    result.new_application_alerts = notifications.newApplication;
  }
  if (notifications.score !== undefined) {
    result.score_alerts = notifications.score;
  }
  
  return result;
}

// Export all transformation functions
module.exports = {
  snakeToCamel,
  camelToSnake,
  toCamelCase,
  toSnakeCase,
  transformNotifications,
  transformNotificationsToDb
};
