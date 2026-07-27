// ============================================================================
// NOTIFICATIONS ROUTES - SUPABASE VERSION
// ============================================================================
// Handles user notifications
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect } = require('./utils/authMiddleware');

// ============================================================================
// GET /api/notifications - Get recent notifications for user
// ============================================================================
router.get('/', protect, async (req, res) => {
  try {
    const { data: notifications, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', req.user.userId)
      .order('created_at', { ascending: false })
      .limit(20);
    
    if (error) {
      console.error('[Notifications] Error fetching notifications:', error);
      return res.status(500).json({ message: 'Failed to fetch notifications' });
    }
    
    // Add _id alias for MongoDB compatibility (frontend expects _id)
    const notificationsWithId = notifications ? notifications.map(n => {
      const camelNotif = toCamelCase(n);
      camelNotif._id = camelNotif.id; // Add _id alias
      return camelNotif;
    }) : [];
    
    res.status(200).json(notificationsWithId);
    
  } catch (error) {
    console.error('[Notifications] Error fetching notifications:', error);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
});

// ============================================================================
// GET /api/notifications/unread-count - Get count of unread notifications
// ============================================================================
router.get('/unread-count', protect, async (req, res) => {
  try {
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', req.user.userId)
      .eq('is_read', false);
    
    if (error) {
      console.error('[Notifications] Error fetching unread count:', error);
      return res.status(500).json({ message: 'Failed to fetch unread count' });
    }
    
    res.status(200).json({ count: count || 0 });
    
  } catch (error) {
    console.error('[Notifications] Error fetching unread count:', error);
    res.status(500).json({ message: 'Failed to fetch unread count' });
  }
});

// ============================================================================
// PUT /api/notifications/:id/read - Mark single notification as read
// ============================================================================
router.put('/:id/read', protect, async (req, res) => {
  try {
    const { data: notification, error: findError } = await supabase
      .from('notifications')
      .select('id')
      .eq('id', req.params.id)
      .eq('user_id', req.user.userId)
      .single();
    
    if (findError || !notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .eq('user_id', req.user.userId);
    
    if (updateError) {
      console.error('[Notifications] Error marking notification as read:', updateError);
      return res.status(500).json({ message: 'Failed to mark notification as read' });
    }
    
    res.status(200).json({ message: 'Notification marked as read' });
    
  } catch (error) {
    console.error('[Notifications] Error marking notification as read:', error);
    res.status(500).json({ message: 'Failed to mark notification as read' });
  }
});

// ============================================================================
// PUT /api/notifications/mark-all-read - Mark all notifications as read
// ============================================================================
router.put('/mark-all-read', protect, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user.userId)
      .eq('is_read', false)
      .select();
    
    if (error) {
      console.error('[Notifications] Error marking all notifications as read:', error);
      return res.status(500).json({ message: 'Failed to mark all notifications as read' });
    }
    
    res.status(200).json({ 
      message: 'All notifications marked as read',
      modifiedCount: data ? data.length : 0
    });
    
  } catch (error) {
    console.error('[Notifications] Error marking all notifications as read:', error);
    res.status(500).json({ message: 'Failed to mark all notifications as read' });
  }
});

// ============================================================================
// DELETE /api/notifications/:id - Delete a notification
// ============================================================================
router.delete('/:id', protect, async (req, res) => {
  try {
    const { data: notification, error: deleteError } = await supabase
      .from('notifications')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.userId)
      .select()
      .single();
    
    if (deleteError || !notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    res.status(200).json({ message: 'Notification deleted successfully' });
    
  } catch (error) {
    console.error('[Notifications] Error deleting notification:', error);
    res.status(500).json({ message: 'Failed to delete notification' });
  }
});

module.exports = router;
