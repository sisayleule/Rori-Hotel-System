// ============================================================================
// MESSAGES ROUTES - SUPABASE VERSION
// ============================================================================
// Handles messaging between students and HR
// Maintains exact API contract compatibility with MongoDB version
// ============================================================================

const express = require('express');
const router = express.Router();

// Import Supabase client and utilities
const supabase = require('./utils/supabaseClient');
const { toCamelCase } = require('./utils/caseTransform');
const { protect, requireRole } = require('./utils/authMiddleware');

// Import shared utilities from original server
const { sendNewMessageEmail } = require('../../rori-hotel/server/utils/emailService');
const { createNotification } = require('../../rori-hotel/server/utils/notifications');

// ============================================================================
// GET /api/messages/thread/hr - Get student's thread with HR
// ============================================================================
router.get('/thread/hr', protect, requireRole('student'), async (req, res) => {
  try {
    const currentUserId = req.user.userId;
    
    // Find HR user
    const { data: hrUser, error: hrError } = await supabase
      .from('users')
      .select('id')
      .eq('role', 'hr')
      .limit(1)
      .single();
    
    if (hrError || !hrUser) {
      return res.status(404).json({ message: "HR account not found" });
    }
    
    // Get all messages between student and HR
    const { data: messages, error: messagesError } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${hrUser.id}),and(sender_id.eq.${hrUser.id},receiver_id.eq.${currentUserId})`)
      .order('created_at', { ascending: true });
    
    if (messagesError) {
      console.error('Error fetching messages:', messagesError);
      return res.status(500).json({ message: "Could not retrieve thread" });
    }
    
    // Mark incoming HR messages as read
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('sender_id', hrUser.id)
      .eq('receiver_id', currentUserId)
      .eq('is_read', false);
    
    return res.status(200).json({
      messages: messages ? messages.map(m => toCamelCase(m)) : [],
      hrUserId: hrUser.id
    });
    
  } catch (error) {
    console.error('Error in HR thread fetch:', error);
    return res.status(500).json({ message: "Could not retrieve thread" });
  }
});

// ============================================================================
// GET /api/messages/threads - Get all thread summaries (HR only)
// ============================================================================
router.get('/threads', protect, requireRole('hr'), async (req, res) => {
  try {
    const currentUserId = req.user.userId;
    
    // Get all messages involving HR
    const { data: allMessagesList, error: messagesError } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
      .order('created_at', { ascending: false });
    
    if (messagesError) {
      console.error('Error fetching messages:', messagesError);
      return res.status(500).json({ message: "Could not fetch summaries list" });
    }
    
    // Build threads map
    const threadsMap = {};
    
    for (const msg of allMessagesList || []) {
      const otherPersonIdStr = msg.sender_id === currentUserId 
        ? msg.receiver_id 
        : msg.sender_id;
      
      if (!threadsMap[otherPersonIdStr]) {
        threadsMap[otherPersonIdStr] = {
          lastMessage: msg,
          unreadCount: 0,
          otherUserId: otherPersonIdStr
        };
      }
      
      if (msg.receiver_id === currentUserId && msg.is_read === false) {
        threadsMap[otherPersonIdStr].unreadCount += 1;
      }
    }
    
    // Get user details for each thread
    for (const otherUserIdStr of Object.keys(threadsMap)) {
      const { data: matchedUserRecord } = await supabase
        .from('users')
        .select('full_name, role')
        .eq('id', otherUserIdStr)
        .single();
      
      if (matchedUserRecord) {
        threadsMap[otherUserIdStr].fullName = matchedUserRecord.full_name;
        threadsMap[otherUserIdStr].role = matchedUserRecord.role;
      } else {
        threadsMap[otherUserIdStr].fullName = "Unknown User";
        threadsMap[otherUserIdStr].role = "student";
      }
    }
    
    const summariesArrayResult = Object.values(threadsMap).map(thread => toCamelCase(thread));
    
    return res.status(200).json(summariesArrayResult);
    
  } catch (err) {
    console.error('Error fetching HR summary list:', err);
    return res.status(500).json({ message: "Could not fetch summaries list" });
  }
});

// ============================================================================
// GET /api/messages/thread/:userId - Get specific thread
// ============================================================================
router.get('/thread/:userId', protect, requireRole('hr', 'student'), async (req, res) => {
  try {
    const otherUserId = req.params.userId;
    const currentUserId = req.user.userId;
    
    // Get other user details for authorization
    const { data: otherUser, error: otherUserError } = await supabase
      .from('users')
      .select('role')
      .eq('id', otherUserId)
      .single();
    
    if (otherUserError || !otherUser) {
      return res.status(404).json({ message: "Conversation user not found" });
    }
    
    // MANUAL AUTHORIZATION - Students can only message HR
    if (req.user.role === 'student' && otherUser.role !== 'hr') {
      return res.status(403).json({ message: "Students can only open HR message threads" });
    }
    
    // MANUAL AUTHORIZATION - HR can only message students
    if (req.user.role === 'hr' && otherUser.role !== 'student') {
      return res.status(403).json({ message: "HR can only open student message threads" });
    }
    
    // Get all messages between these two users
    const { data: messages, error: messagesError } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUserId})`)
      .order('created_at', { ascending: true });
    
    if (messagesError) {
      console.error('Error fetching messages:', messagesError);
      return res.status(500).json({ message: "Could not fetch thread details" });
    }
    
    // Mark messages as read
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('sender_id', otherUserId)
      .eq('receiver_id', currentUserId)
      .eq('is_read', false);
    
    return res.status(200).json(messages ? messages.map(m => toCamelCase(m)) : []);
    
  } catch (err) {
    console.error('Error in loaded thread retrieval:', err);
    return res.status(500).json({ message: "Could not fetch thread details" });
  }
});

// ============================================================================
// POST /api/messages - Send a new message
// ============================================================================
router.post('/', protect, requireRole('hr', 'student'), async (req, res) => {
  try {
    const receiverId = req.body.receiverId;
    const body = req.body.body;
    
    // Validate message body
    if (!body || !body.trim()) {
      return res.status(400).json({ message: "cannot send an empty message" });
    }
    
    const currentUserId = req.user.userId;
    
    // Get receiver user details
    const { data: receiverUser, error: receiverError } = await supabase
      .from('users')
      .select('*')
      .eq('id', receiverId)
      .single();
    
    // Get sender user details
    const { data: senderUser, error: senderError } = await supabase
      .from('users')
      .select('*')
      .eq('id', currentUserId)
      .single();
    
    if (receiverError || senderError || !receiverUser || !senderUser) {
      return res.status(404).json({ message: "Message sender or receiver not found" });
    }
    
    // MANUAL AUTHORIZATION - Students can only message HR
    if (senderUser.role === 'student' && receiverUser.role !== 'hr') {
      return res.status(403).json({ message: "Students can only message HR" });
    }
    
    // MANUAL AUTHORIZATION - HR can only message students
    if (senderUser.role === 'hr' && receiverUser.role !== 'student') {
      return res.status(403).json({ message: "HR can only message students" });
    }
    
    // Create message
    const { data: savedMessage, error: insertError } = await supabase
      .from('messages')
      .insert({
        sender_id: currentUserId,
        receiver_id: receiverId,
        sender_role: senderUser.role,
        message: body.trim(),
        is_read: false
      })
      .select()
      .single();
    
    if (insertError) {
      console.error('Error inserting message:', insertError);
      return res.status(500).json({ message: "Could not process message delivery" });
    }
    
    // Create notification for receiver
    try {
      const link = receiverUser.role === 'hr' ? '/hr/messages' : '/student/messages';
      await createNotification(
        receiverId,
        'New Message',
        `You have a new message from ${senderUser.full_name}`,
        link,
        'message'
      );
    } catch (notifErr) {
      console.error('Failed to dispatch message notification alert:', notifErr);
    }
    
    // Send email notification
    if (receiverUser.email) {
      try {
        await sendNewMessageEmail(receiverUser.email, receiverUser.full_name, senderUser.full_name);
      } catch (emailErr) {
        console.error('Failed to send message email notification:', emailErr.message);
      }
    }
    
    return res.status(201).json(toCamelCase(savedMessage));
    
  } catch (err) {
    console.error('Error sending message:', err);
    return res.status(500).json({ message: "Could not process message delivery" });
  }
});

// ============================================================================
// GET /api/messages/unread-count - Get count of unread messages
// ============================================================================
router.get('/unread-count', protect, async (req, res) => {
  try {
    const currentUserId = req.user.userId;
    
    // Count unread messages
    const { count: unreadMessagesCount, error: countError } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', currentUserId)
      .eq('is_read', false);
    
    if (countError) {
      console.error('Error counting unread messages:', countError);
      return res.status(500).json({ message: "Could not count messages" });
    }
    
    return res.status(200).json({ count: unreadMessagesCount || 0 });
    
  } catch (err) {
    console.error('Error on counting unreads:', err);
    return res.status(500).json({ message: "Could not count messages" });
  }
});

module.exports = router;
