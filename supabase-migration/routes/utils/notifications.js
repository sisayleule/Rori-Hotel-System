// Copied from rori-hotel/server/utils/notifications.js for Supabase migration
// Modified to work with Supabase instead of MongoDB models
// This file contains helper functions to create notifications in the database for users.
// Notifications appear in the bell icon dropdown to keep users informed about important system events.
const supabase = require('./supabaseClient'); // Import Supabase client instead of MongoDB models.

/**
 * Creates a notification for a target user and saves it to the Supabase database.
 * @param {string} userId - The UUID of the user who will receive this notification.
 * @param {string} title - The short heading text displayed as the notification title.
 * @param {string} message - The full descriptive text explaining the notification content.
 * @param {string} link - Optional URL path to navigate to when the notification is clicked.
 * @param {string} type - The notification category (message, application, approval, rejection, score, result, feedback, attendance).
 */
const createNotification = async (userId, title, message, link = '', type = 'application') => { // Accept all notification parameters.
  try { // Start error handling block.
    if (!userId) return; // Exit early if no userId provided.
    
    // Insert notification into Supabase notifications table
    const { error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId, // Set the recipient user ID (snake_case for Postgres).
        title: title, // Set the notification headline.
        message: message, // Set the notification detailed text.
        link: link, // Set the navigation destination path.
        type: type, // Set the notification category type.
        is_read: false // Default to unread.
      }); // Close insert operation.
    
    if (error) {
      console.error('[Notification] Error creating database notification:', error); // Log error.
      return;
    }
    
    console.log(`[Notification] Created alert for user ${userId}: "${title}"`); // Log success message.
  } catch (err) { // Catch any database errors.
    console.error('[Notification] Error creating database notification:', err); // Log error silently.
  } // Close try-catch block.
}; // Close function definition.

/**
 * Broadcasts a notification alert to all users holding a specific role (such as 'hr').
 * @param {string} role - The user role to broadcast to (hr, student, supervisor_*).
 * @param {string} title - The notification title.
 * @param {string} message - The notification message text.
 * @param {string} link - Optional navigation link.
 * @param {string} type - The notification type category.
 */
const notifyAllWithRole = async (role, title, message, link = '', type = 'application') => { // Accept all broadcast parameters.
  try { // Start error handling block.
    console.log(`[notifyAllWithRole] Starting notification for role: ${role}`);
    console.log(`[notifyAllWithRole] Title: "${title}"`);
    console.log(`[notifyAllWithRole] Message: "${message}"`);
    
    // Find all users with the specified role using Supabase
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, full_name, email')
      .eq('role', role); // Find all users with the specified role.
    
    if (usersError) {
      console.error(`[notifyAllWithRole] Error fetching users with role ${role}:`, usersError);
      return;
    }
    
    console.log(`[notifyAllWithRole] Found ${users?.length || 0} users with role ${role}`);
    if (users && users.length > 0) {
      console.log(`[notifyAllWithRole] Users:`, users.map(u => `${u.full_name} (${u.email})`).join(', '));
    }
    
    // Create notification for each user
    for (const targetUser of users || []) { // Loop through each user.
      console.log(`[notifyAllWithRole] Creating notification for user: ${targetUser.full_name} (${targetUser.id})`);
      await createNotification(targetUser.id, title, message, link, type); // Create notification for each user.
    } // Close loop.
    
    console.log(`[notifyAllWithRole] Completed notification for role: ${role}`);
  } catch (err) { // Catch any errors.
    console.error(`[notifyAllWithRole] Broadcast to role ${role} failed:`, err); // Log error silently.
  } // Close try-catch block.
}; // Close function definition.

module.exports = { // Export both functions.
  createNotification, // Export createNotification function.
  notifyAllWithRole // Export notifyAllWithRole function.
}; // Close exports.
