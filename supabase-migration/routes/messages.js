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

// Import shared utilities from local utils
const { sendNewMessageEmail } = require('./utils/emailService');
const { createNotification } = require('./utils/notifications');

// Helper function to transform message for frontend compatibility
// MongoDB Message model used 'body' field, Postgres uses 'message' field
// This aliases 'message' to 'body' to maintain API contract
const transformMessageForFrontend = (msg) => {
  const camelCased = toCamelCase(msg);
  return {
    ...camelCased,
    body: camelCased.message || msg.message  // Alias message → body
  };
};

// ============================================================================
// GET /api/messages/thread/hr - Get student's OR college manager's thread with HR
// ============================================================================
router.get('/thread/hr', protect, requireRole('student', 'college_manager'), async (req, res) => {
  try {
    const currentUserId = req.user.userId;
    
    // Find HR user (use array query instead of .single() for reliability)
    const { data: hrUsers, error: hrError } = await supabase
      .from('users')
      .select('id')
      .eq('role', 'hr');
    
    console.log('[/thread/hr] HR query result - hrUsers:', hrUsers);
    console.log('[/thread/hr] HR query result - hrError:', hrError);
    console.log('[/thread/hr] HR query result - hrUsers type:', typeof hrUsers);
    console.log('[/thread/hr] HR query result - hrUsers length:', hrUsers?.length);
    
    if (hrError || !hrUsers || hrUsers.length === 0) {
      console.error('[/thread/hr] HR user lookup failed:', hrError);
      return res.status(404).json({ message: "HR account not found" });
    }
    
    const hrUser = hrUsers[0]; // Get first HR user
    
    // Get all messages between student and HR
    const orQuery = `and(sender_id.eq.${currentUserId},receiver_id.eq.${hrUser.id}),and(sender_id.eq.${hrUser.id},receiver_id.eq.${currentUserId})`;
    
    const { data: messages, error: messagesError } = await supabase
      .from('messages')
      .select('*')
      .or(orQuery)
      .order('created_at', { ascending: true });
    
    if (messagesError) {
      console.error('[/thread/hr] Error fetching messages:', messagesError);
      return res.status(500).json({ message: "Could not retrieve thread" });
    }
    
    // Mark incoming HR messages as read
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('sender_id', hrUser.id)
      .eq('receiver_id', currentUserId)
      .eq('is_read', false);
    
    console.log('[/thread/hr] ===== RESPONSE DATA =====');
    console.log('[/thread/hr] Number of messages:', messages?.length || 0);
    console.log('[/thread/hr] Full messages array:', JSON.stringify(messages, null, 2));
    console.log('[/thread/hr] After transform:', JSON.stringify(messages ? messages.map(transformMessageForFrontend) : [], null, 2));
    console.log('[/thread/hr] ========================');
    
    return res.status(200).json({
      messages: messages ? messages.map(transformMessageForFrontend) : [],
      hrUserId: hrUser.id
    });
    
  } catch (error) {
    console.error('[/thread/hr] Error:', error);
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
      .order('created_at', { ascending: false});
    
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
// GET /api/messages/college-manager-threads - Get all college manager threads (HR only)
// ============================================================================
router.get('/college-manager-threads', protect, requireRole('hr'), async (req, res) => {
  try {
    // Get all college managers
    const { data: collegeManagers, error: managersError } = await supabase
      .from('users')
      .select('id, full_name, email')
      .eq('role', 'college_manager')
      .order('full_name', { ascending: true });
    
    if (managersError) {
      console.error('Error fetching college managers:', managersError);
      return res.status(500).json({ message: "Could not fetch college managers" });
    }
    
    const currentUserId = req.user.userId;
    const threads = [];
    
    // For each college manager, get last message and unread count
    for (const manager of collegeManagers || []) {
      // Get last message between HR and this manager
      const { data: messages, error: messagesError } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${manager.id}),and(sender_id.eq.${manager.id},receiver_id.eq.${currentUserId})`)
        .order('created_at', { ascending: false })
        .limit(1);
      
      // Count unread messages from this manager
      const { count: unreadCount, error: countError } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('sender_id', manager.id)
        .eq('receiver_id', currentUserId)
        .eq('is_read', false);
      
      threads.push({
        otherUserId: manager.id,
        fullName: manager.full_name,
        email: manager.email,
        role: 'college_manager',
        lastMessage: messages && messages.length > 0 ? messages[0] : null,
        unreadCount: unreadCount || 0
      });
    }
    
    return res.status(200).json(threads.map(thread => toCamelCase(thread)));
    
  } catch (err) {
    console.error('Error fetching college manager threads:', err);
    return res.status(500).json({ message: "Could not fetch college manager threads" });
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
    
    // MANUAL AUTHORIZATION - College managers can only message HR
    if (req.user.role === 'college_manager' && otherUser.role !== 'hr') {
      return res.status(403).json({ message: "College managers can only message HR" });
    }
    
    // MANUAL AUTHORIZATION - HR can message students and college managers
    if (req.user.role === 'hr' && otherUser.role !== 'student' && otherUser.role !== 'college_manager') {
      return res.status(403).json({ message: "HR can only message students and college managers" });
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
    
    return res.status(200).json(messages ? messages.map(transformMessageForFrontend) : []);
    
  } catch (err) {
    console.error('Error in loaded thread retrieval:', err);
    return res.status(500).json({ message: "Could not fetch thread details" });
  }
});

// ============================================================================
// POST /api/messages - Send a new message
// ============================================================================
router.post('/', protect, requireRole('hr', 'student', 'college_manager'), async (req, res) => {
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
    
    // MANUAL AUTHORIZATION - College managers can only message HR
    if (senderUser.role === 'college_manager' && receiverUser.role !== 'hr') {
      return res.status(403).json({ message: "College managers can only message HR" });
    }
    
    // MANUAL AUTHORIZATION - HR can message students and college managers
    if (senderUser.role === 'hr' && receiverUser.role !== 'student' && receiverUser.role !== 'college_manager') {
      return res.status(403).json({ message: "HR can only message students and college managers" });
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
      const link = receiverUser.role === 'hr' 
        ? '/hr/messages' 
        : receiverUser.role === 'college_manager'
          ? '/college-manager/messages'
          : '/student/messages';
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
    
    return res.status(201).json(transformMessageForFrontend(savedMessage));
    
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
