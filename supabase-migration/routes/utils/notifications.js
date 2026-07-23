// ============================================================================
// NOTIFICATION UTILITIES - SUPABASE VERSION
// ============================================================================
// Helper functions to create notifications in Supabase database
// Adapted from MongoDB implementation to use Supabase client
// ============================================================================

const supabase = require('./supabaseClient');

/**
 * Creates a notification for a target user and saves it to the database.
 * @param {string} userId - The UUID of the user who will receive this notification.
 * @param {string} title - The short heading text displayed as the notification title.
 * @param {string} message - The full descriptive text explaining the notification content.
 * @param {string} link - Optional URL path to navigate to when the notification is clicked.
 * @param {string} type - The notification category (message, application, approval, rejection, score, result, feedback, attendance).
 */
const createNotification = async (userId, title, message, link = '', type = 'application') => {
  try {
    if (!userId) return; // Exit early if no userId provided.
    
    const { error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        title: title,
        message: message,
        link: link,
        type: type,
        is_read: false
      });
    
    if (error) {
      console.error('[Notification] Error creating database notification:', error);
    } else {
      console.log(`[Notification] Created alert for user ${userId}: "${title}"`);
    }
  } catch (err) {
    console.error('[Notification] Error creating database notification:', err);
  }
};

/**
 * Broadcasts a notification alert to all users holding a specific role (such as 'hr').
 * @param {string} role - The user role to broadcast to (hr, student, supervisor_*).
 * @param {string} title - The notification title.
 * @param {string} message - The notification message text.
 * @param {string} link - Optional navigation link.
 * @param {string} type - The notification type category.
 */
const notifyAllWithRole = async (role, title, message, link = '', type = 'application') => {
  try {
    // Find all users with the specified role
    const { data: users, error } = await supabase
      .from('users')
      .select('id')
      .eq('role', role);
    
    if (error) {
      console.error(`[Notification] Error finding users with role ${role}:`, error);
      return;
    }
    
    if (!users || users.length === 0) {
      console.log(`[Notification] No users found with role ${role}`);
      return;
    }
    
    // Create notification for each user
    for (const targetUser of users) {
      await createNotification(targetUser.id, title, message, link, type);
    }
  } catch (err) {
    console.error(`[Notification] Broadcast to role ${role} failed:`, err);
  }
};

module.exports = {
  createNotification,
  notifyAllWithRole
};
