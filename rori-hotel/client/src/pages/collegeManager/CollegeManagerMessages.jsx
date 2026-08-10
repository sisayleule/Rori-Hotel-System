// College Manager Messages page - allows college managers to communicate with HR
// Reuses the same chat UI pattern as StudentMessages.jsx
import React, { useState, useEffect, useRef } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import api from '../../utils/api';

const CollegeManagerMessages = () => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [hrUserId, setHrUserId] = useState(null);

  const bottomRef = useRef(null);

  // Fetch HR user ID and messages
  const fetchHRAndMessages = async () => {
    try {
      // Get HR user ID from dedicated endpoint
      const hrResponse = await api.get('/get-hr-user');
      const hrId = hrResponse.data.hrUserId;
      setHrUserId(hrId);
      
      // Now fetch the messages
      const messagesResponse = await api.get(`/messages-thread/${hrId}`);
      setMessages(messagesResponse.data.messages);
      
    } catch (err) {
      console.error('Failed to load messages:', err);
      setError('Could not load messages. Please refresh the page.');
    }
  };

  // Fetch messages from HR thread
  const fetchMessages = async (hrId) => {
    try {
      const responseData = await api.get(`/messages-thread/${hrId}`);
      setMessages(responseData.data.messages);
    } catch (err) {
      console.warn('Silent messages polling failed:', err);
    }
  };

  // Initialize thread on mount
  useEffect(() => {
    const initialize = async () => {
      try {
        await fetchHRAndMessages();
      } catch (err) {
        console.error('Failed to load messages:', err);
        setError('Could not load messages. Please refresh the page.');
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, []);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Poll for new messages every 15 seconds
  useEffect(() => {
    if (!hrUserId) return;
    
    const pollIntervalId = setInterval(() => {
      fetchMessages(hrUserId);
    }, 15000);

    return () => {
      clearInterval(pollIntervalId);
    };
  }, [hrUserId]);

  // Send message handler
  const handleSend = async (e) => {
    if (e && e.preventDefault) {
      e.preventDefault();
    }

    if (!newMessage.trim()) {
      return;
    }

    setSending(true);

    try {
      await api.post('/messages-send', {
        receiver_id: hrUserId,
        content: newMessage.trim()
      });
      setNewMessage('');
      await fetchMessages(hrUserId);
    } catch (err) {
      console.error('Failed to send message:', err);
      setError('Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardLayout role="college_manager" pageTitle="Messages">
      
      {/* Chat container */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-100 flex flex-col h-[600px] w-full max-w-4xl mx-auto overflow-hidden font-sans">
        
        {/* Header */}
        <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center gap-4 select-none">
          
          {/* HR Avatar */}
          <div className="w-10 h-10 rounded-full bg-[#12110e] flex items-center justify-center text-[#C9A84C] font-bold text-sm shrink-0 shadow-xs">
            H
          </div>
          
          {/* Header text */}
          <div className="flex flex-col">
            <span className="text-sm font-bold text-gray-900 leading-tight">
              HR Office
            </span>
            <span className="text-xs text-gray-400 mt-0.5 font-medium">
              Rori Hotel Management
            </span>
          </div>
          
        </div>

        {/* Loading state */}
        {loading && (
          <div className="flex-1 flex items-center justify-center bg-gray-50/50">
            <p className="text-xs font-bold tracking-wider text-gray-400 uppercase">
              Loading messages...
            </p>
          </div>
        )}

        {/* Error banner */}
        {!loading && error && (
          <div className="mx-6 mt-4 p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold text-center">
            {error}
          </div>
        )}

        {/* Messages thread */}
        {!loading && (
          <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col space-y-4 bg-gray-50/20 md:bg-gray-50/40">
            
            {/* Empty state */}
            {messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                <p className="text-xs font-medium text-gray-400 max-w-sm leading-relaxed">
                  No messages yet. You can message HR for any questions or updates about your college's students.
                </p>
              </div>
            ) : (
              // Map messages
              messages.map((message) => {
                const isFromHR = message.sender_id === hrUserId;
                
                return (
                  <div
                    key={message.id}
                    className={`flex ${isFromHR ? 'justify-start' : 'justify-end'} w-full`}
                  >
                    
                    {/* Message bubble */}
                    <div
                      className={`max-w-[75%] p-3.5 rounded-2xl shadow-xs transition-shadow duration-300 ${
                        isFromHR
                          ? 'bg-white border border-gray-150 text-gray-800 rounded-bl-none'
                          : 'bg-[#C9A84C] text-[#12110e] rounded-br-none font-medium'
                      }`}
                    >
                      
                      {/* Message text */}
                      <p className="text-sm leading-relaxed break-words font-sans">
                        {message.body}
                      </p>
                      
                      {/* Timestamp */}
                      <span
                        className={`text-[9px] uppercase tracking-wider block text-right mt-1.5 select-none font-semibold ${
                          isFromHR ? 'text-gray-400' : 'text-[#12110e]/50'
                        }`}
                      >
                        {new Date(message.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      
                    </div>
                    
                  </div>
                );
              })
            )}

            {/* Scroll anchor */}
            <div ref={bottomRef} />
            
          </div>
        )}

        {/* Input area */}
        <div className="p-4 bg-white border-t border-gray-100 flex items-center gap-2">
          
          {/* Text input */}
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => { e.key === 'Enter' && handleSend(); }}
            placeholder="Type your message to HR..."
            disabled={sending || loading}
            className="flex-1 bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#C9A84C] rounded-xl px-4 py-3 text-sm focus:outline-none transition-all duration-300 disabled:opacity-50"
          />
          
          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={sending || !newMessage.trim() || loading}
            className="bg-[#C9A84C] hover:bg-[#b59540] disabled:bg-gray-100 text-[#12110e] disabled:text-gray-400 text-xs font-bold uppercase tracking-wider px-5 py-3 rounded-xl transition-all duration-300 cursor-pointer disabled:cursor-not-allowed uppercase shadow-sm select-none"
          >
            {sending ? 'Sending' : 'Send'}
          </button>
          
        </div>
        
      </div>
      
    </DashboardLayout>
  );
};

export default CollegeManagerMessages;
