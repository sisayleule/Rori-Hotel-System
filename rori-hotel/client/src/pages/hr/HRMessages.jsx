// This page shows HR all message threads with students and lets HR read and reply to each conversation.
import React, { useState, useEffect, useRef } from 'react'; // Import React, hooks for state, side-effects, and references.
import DashboardLayout from '../../components/DashboardLayout'; // Import parent responsive layout framework wrapper.
import api from '../../utils/api'; // Import configured Axios networking handler instance.

// Create the HRMessages functional component.
const HRMessages = () => {
  // Trace conversation threads summary list on reactive state.
  const [threads, setThreads] = useState([]); // Stores all active conversational summaries.
  // Track currently active conversation thread summary.
  const [activeThread, setActiveThread] = useState(null); // Initially null until selected.
  // Store all messages within the active individual thread.
  const [messages, setMessages] = useState([]); // Array listing chronological messages.
  // Reactive text string state mapping typed chat messages in form.
  const [newMessage, setNewMessage] = useState(''); // Text field input accumulator.
  // Track loading state for threads list retrieval.
  const [loadingThreads, setLoadingThreads] = useState(true); // Boolean flag starting true.
  // Track loading state for active chat thread messages retrieval.
  const [loadingMessages, setLoadingMessages] = useState(false); // Boolean flag starting false.
  // Track writing execution state while dispatching messages.
  const [sending, setSending] = useState(false); // Disable form inputs while active.
  // String state containing backend transaction error descriptions.
  const [error, setError] = useState(''); // Holds readable error labels.
  // Track compose new message UI state.
  const [showNewMessageUI, setShowNewMessageUI] = useState(false); // Toggle new message composer.
  // Store all students list for new message composition.
  const [allStudents, setAllStudents] = useState([]); // Array of all students.
  // Store all recipients (students + college managers) for dropdown.
  const [allRecipients, setAllRecipients] = useState([]); // Array of all possible message recipients.
  // Track selected student for new message.
  const [selectedStudent, setSelectedStudent] = useState(null); // Selected student object.
  // Track loading state for students list.
  const [loadingStudents, setLoadingStudents] = useState(false); // Boolean flag.

  // Create standard ref targeting bottom element in scroll view.
  const bottomRef = useRef(null); // Reference to auto scroll chat panel.

  // Mount useEffect to query threads list once upon initial load.
  useEffect(() => {
    // Declare asynchronous function fetchThreads to retrieve conversation partners.
    const fetchThreads = async () => {
      // Implement protective try-catch block for network operations.
      try {
        // Dispatch GET request calling messages threads summary endpoints.
        const response = await api.get('/messages-threads'); // Execute HTTP request.
        // Transform response data to match frontend expectations
        const transformedThreads = (response.data.threads || []).map(thread => ({
          otherUserId: thread.user.id,
          fullName: thread.user.full_name,
          email: thread.user.email,
          role: thread.user.role,
          lastMessageBody: thread.lastMessage.body,
          lastMessageTime: thread.lastMessage.created_at,
          unreadCount: thread.unreadCount,
          lastMessage: {
            body: thread.lastMessage.body,
            createdAt: thread.lastMessage.created_at
          }
        }));
        // Update threads state mapping backend response payload correctly.
        setThreads(transformedThreads); // Save transformed results.
      } catch (err) {
        // Output failure info onto readable error state.
        setError('could not load message threads'); // Set system alert string.
      } finally {
        // Close loading state toggle indicator.
        setLoadingThreads(false); // Toggle threads loading off.
      }
    };
    // Trigger asynchronous fetch call.
    fetchThreads(); // Fire fetch function.
  }, []); // Run exact mounting sequence.

  // Mount second useEffect depending on changes to active selected conversation partner.
  useEffect(() => {
    // If active selected partner is null or missing otherUserId.
    if (!activeThread || !activeThread.otherUserId) {
      // Return early because no conversation content can be fetched.
      return; // Stop thread messages fetch.
    }
    // Declare asynchronous function loadMessages to fetch selected conversational history.
    const loadMessages = async () => {
      // Implement protective try-catch block.
      try {
        // Turn on messages loading indicator toggle.
        setLoadingMessages(true); // Enable loading state.
        // Retrieve messaging log details for targeted partner ID.
        const response = await api.get(`/messages-thread/${activeThread.otherUserId}`); // Execute HTTP call.
        // Transform response data to match frontend expectations
        const transformedMessages = (response.data.messages || []).map(msg => ({
          id: msg.id,
          _id: msg.id, // Keep _id for backwards compatibility with key prop
          body: msg.body,
          senderId: msg.sender_id,
          receiverId: msg.receiver_id,
          createdAt: msg.created_at,
          isRead: msg.is_read
        }));
        // Populate messages list state mapping returned conversation logs array.
        setMessages(transformedMessages); // Hydrate messages list.
      } catch (err) {
        // Capture and persist communication errors.
        setError('could not load thread messages'); // Set system alert string.
      } finally {
        // Terminate active load indicators.
        setLoadingMessages(false); // Toggle load off.
      }
    };
    // Trigger message loading routine.
    loadMessages(); // Direct function call.
  }, [activeThread]); // Listen to currently selected thread state changes.

  // Mount third useEffect tracking messages collection updates.
  useEffect(() => {
    // Inspect if scrolling element reference exists on layout.
    if (bottomRef.current) {
      // Perform automated scroll focusing onto the newly rendered list items.
      bottomRef.current.scrollIntoView({ behavior: 'smooth' }); // Center view bottom.
    }
  }, [messages]); // Re-trigger upon changes in active thread messages list length.

  // Declare conversational message sending dispatch handler function.
  const handleSend = async () => {
    // Validate that typing value is not empty after space trims.
    if (!newMessage.trim()) {
      // Abort submission if validation conditions fail.
      return; // Halt logic execution flow.
    }
    // Validate that a recipient is selected (either from thread or new message).
    if (!activeThread || !activeThread.otherUserId) {
      // Show error if no recipient selected.
      setError('please select a student to send message'); // Set error.
      return; // Halt execution.
    }
    // Set writing transaction indicators to prevent duplications.
    setSending(true); // Toggle sending indicators.
    // Wrap remote backend writing sequences inside try-catch block.
    try {
      // Post serialized message elements onto backend endpoints.
      await api.post('/messages-send', {
        receiverId: activeThread.otherUserId, // Bind recipient target id.
        body: newMessage.trim() // Bind text body.
      });
      // Immediately pull latest thread history logs to update screen feed.
      const response = await api.get(`/messages-thread/${activeThread.otherUserId}`); // Dispatch GET call.
      // Transform response data to match frontend expectations
      const transformedMessages = (response.data.messages || []).map(msg => ({
        id: msg.id,
        _id: msg.id, // Keep _id for backwards compatibility with key prop
        body: msg.body,
        senderId: msg.sender_id,
        receiverId: msg.receiver_id,
        createdAt: msg.created_at,
        isRead: msg.is_read
      }));
      // Update local feed with retrieved list records.
      setMessages(transformedMessages); // Reset messages array.
      // Clear message typing box content.
      setNewMessage(''); // Empty input field value.
      // If this was a new message composition, close the composer and refresh threads.
      if (showNewMessageUI) {
        // Close new message UI.
        setShowNewMessageUI(false); // Hide composer.
        // Clear selected student.
        setSelectedStudent(null); // Clear selection.
        // Refresh threads list to include new conversation.
        const threadsResponse = await api.get('/messages-threads'); // Fetch threads.
        // Transform response data to match frontend expectations
        const transformedThreads = (threadsResponse.data.threads || []).map(thread => ({
          otherUserId: thread.user.id,
          fullName: thread.user.full_name,
          email: thread.user.email,
          role: thread.user.role,
          lastMessageBody: thread.lastMessage.body,
          lastMessageTime: thread.lastMessage.created_at,
          unreadCount: thread.unreadCount,
          lastMessage: {
            body: thread.lastMessage.body,
            createdAt: thread.lastMessage.created_at
          }
        }));
        setThreads(transformedThreads); // Update threads with transformed data.
      }
    } catch (err) {
      // Apply helpful descriptive message text onto local error states.
      setError('failed to send message'); // Output warning description.
    } finally {
      // Switch off active sending indicator properties.
      setSending(false); // Toggle writing indicator off.
    }
  };

  // Declare thread selector callback triggering when clicking left side list.
  const handleSelectThread = (thread) => {
    // Assign chosen summary object as active thread tracking item.
    setActiveThread(thread); // Set selecting state.
    // Close new message UI if open.
    setShowNewMessageUI(false); // Hide composer.
    setSelectedStudent(null); // Clear selection.
  };

  // Declare handler for opening new message composer.
  const handleOpenNewMessage = async () => {
    // Clear any previous errors
    setError(''); // Clear error state.
    // Toggle new message UI visibility.
    setShowNewMessageUI(true); // Show composer.
    // Clear active thread selection.
    setActiveThread(null); // Deselect thread.
    // Fetch all students and college managers if not already loaded.
    if (allRecipients.length === 0) {
      // Set loading state.
      setLoadingStudents(true); // Enable loading.
      // Wrap fetch in try-catch.
      try {
        // Fetch all students from backend (HR can see all applications).
        const studentsResponse = await api.get('/applications-list'); // Execute HTTP call.
        const students = studentsResponse.data || [];
        
        // Fetch all users to get college managers - NOTE: returns {users: [...]}
        const usersResponse = await api.get('/users-all'); // Get all users
        const allUsers = usersResponse.data?.users || []; // Access the 'users' property
        const collegeManagers = allUsers.filter(user => user.role === 'college_manager');
        
        // Combine students and college managers into recipients list
        const recipients = [
          ...students.map(student => {
            // Handle both snake_case (from edge function) and camelCase (legacy) formats
            const studentName = student.userId?.full_name || student.userId?.fullName || 'Unknown Student';
            const studentUserId = student.userId?.id || student.userId;
            
            return {
              id: student.id || student._id,
              userId: studentUserId,
              fullName: studentName,
              type: 'student',
              label: `${studentName} (Student)`
            };
          }),
          ...collegeManagers.map(manager => ({
            id: manager.id || manager._id,
            userId: manager.id,
            fullName: manager.fullName || manager.full_name || 'Unknown Manager',
            type: 'college_manager',
            label: `${manager.fullName || manager.full_name || 'Unknown Manager'} (College Manager)`
          }))
        ];
        
        // Update recipients list state.
        setAllRecipients(recipients); // Save combined recipients array.
        setAllStudents(students); // Keep students for backward compatibility.
      } catch (err) {
        // Log error for debugging
        console.error('Error loading recipients:', err);
        // Set error message.
        setError('Could not load recipients list. Please try again.'); // Output error.
      } finally {
        // Disable loading state.
        setLoadingStudents(false); // Toggle off.
      }
    }
  };

  // Declare handler for selecting student from dropdown.
  const handleSelectStudent = (recipient) => {
    // Set selected recipient.
    setSelectedStudent(recipient); // Save recipient object.
    // Create mock thread object to display recipient info in right panel.
    setActiveThread({
      otherUserId: recipient.userId, // Recipient's user ID.
      fullName: recipient.fullName, // Recipient's full name.
      role: recipient.type // Role is either 'student' or 'college_manager'.
    });
  };

  // Declare handler for canceling new message composition.
  const handleCancelNewMessage = () => {
    // Close new message UI.
    setShowNewMessageUI(false); // Hide composer.
    // Clear selected student.
    setSelectedStudent(null); // Clear selection.
    // Clear active thread.
    setActiveThread(null); // Deselect thread.
  };

  // Find local user identifier to correctly format bubbles directions.
  const getLoggedInUserId = () => {
    // Try to safely load stored customer profile data from local browser memory.
    const cachedUser = localStorage.getItem('roriUser'); // Read user details.
    // Inspect whether profile detail string exists.
    if (cachedUser) {
      // Parse information string back into Javascript object.
      const parsedRecord = JSON.parse(cachedUser); // Parse data object.
      // Return the recorded database identifier key of user.
      return parsedRecord.id || parsedRecord.userId; // Securely return identifier.
    }
    // Return empty fallback string if credentials are absent.
    return ''; // Empty return key.
  };

  // Capture user identifier into local variable reference.
  const activeUserId = getLoggedInUserId(); // Store logged in user ID.

  // Build component visual interface layout wrapper.
  return (
    // Wrap entire page inside HR Role authorized standard template framework structure.
    <DashboardLayout role="hr" pageTitle="Messages">
      {/* Display error message if exists */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between">
          <p className="text-sm text-red-600 font-medium">{error}</p>
          <button
            onClick={() => setError('')}
            className="text-red-600 hover:text-red-800 font-bold text-lg ml-4"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}
      {/* Outer container building a solid visual layout card structure with shadow overflow controls */}
      <div className="flex bg-white rounded-xl shadow-sm border border-gray-150 overflow-hidden h-[600px] font-sans">
        {/* LEFT PANEL showing comprehensive conversation threads logs listing */}
        <div className="w-1/3 border-r border-gray-150 flex flex-col overflow-hidden shrink-0 select-none bg-gray-50/50">
          {/* Headline header container displaying simple literal panel titles */}
          <div className="p-4 border-b border-gray-150 flex items-center justify-between">
            {/* Title bold styling using literal label descriptors */}
            <h2 className="text-lg font-bold text-gray-800">Conversations</h2>
            {/* New Message button */}
            <button
              onClick={handleOpenNewMessage}
              className="bg-[#C9A84C] hover:bg-[#B7963A] text-white font-bold text-xs uppercase tracking-wider px-3 py-1.5 rounded-lg transition-colors shadow-xs select-none"
            >
              + New
            </button>
          </div>
          
          {/* Show new message student selector if active */}
          {showNewMessageUI && (
            <div className="p-4 border-b border-gray-150 bg-white">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-gray-800">Select Recipient</h3>
                <button
                  onClick={handleCancelNewMessage}
                  className="text-xs text-gray-500 hover:text-gray-700 font-bold"
                >
                  Cancel
                </button>
              </div>
              {loadingStudents && (
                <p className="text-xs text-gray-500">Loading recipients...</p>
              )}
              {!loadingStudents && allRecipients.length === 0 && (
                <p className="text-xs text-gray-400">No recipients found</p>
              )}
              {!loadingStudents && allRecipients.length > 0 && (
                <select
                  onChange={(e) => {
                    const recipientUserId = e.target.value;
                    const recipient = allRecipients.find(r => r.userId === recipientUserId);
                    if (recipient) handleSelectStudent(recipient);
                  }}
                  className="w-full text-sm border border-gray-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                  defaultValue=""
                >
                  <option value="" disabled>Choose a recipient...</option>
                  {allRecipients.map((recipient) => (
                    <option key={`${recipient.type}-${recipient.userId}`} value={recipient.userId}>
                      {recipient.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
          
          <div className="flex-1 overflow-y-auto">
          {/* Check loading states before presenting summaries list */}
          {loadingThreads && (
            // Notify user about pending information loader.
            <p className="p-4 text-sm text-gray-500 font-medium">Loading conversations...</p>
          )}
          {/* Fallback check in case summaries collection exists but remains empty */}
          {!loadingThreads && threads.length === 0 && (
            // Render friendly simple explanatory status label.
            <p className="p-4 text-sm text-gray-400 font-medium">No conversations yet</p>
          )}
          {/* Map thread list summaries details arrays into custom cards views */}
          {!loadingThreads && threads.map((thread) => {
            // Assess whether the evaluated list thread is active on view.
            const isActive = activeThread && activeThread.otherUserId === thread.otherUserId; // Compute binary match indicator.
            // Return interactive list card widget.
            return (
              <div
                key={thread.otherUserId} // Bind stable database identifier as JSX looping key.
                onClick={() => handleSelectThread(thread)} // Establish interactive click triggers.
                className={`p-4 border-b border-gray-100 flex items-center justify-between cursor-pointer transition-all duration-150 ${
                  isActive ? 'bg-[#FAF6EC] border-l-4 border-[#C9A84C]' : 'hover:bg-gray-50'
                }`} // Golden left border and warm-beige highlights for clicked thread.
              >
                {/* Horizontal row formatting items layout along center lines with generous gap sizing */}
                <div className="flex items-center gap-3 overflow-hidden select-none">
                  {/* Decorative circular avatar monogram showing user initials */}
                  <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center shrink-0">
                    {/* Render first capitalized letter of counterpart's name */}
                    <span className="text-white text-sm font-bold uppercase font-serif">
                      {thread.fullName ? thread.fullName.charAt(0) : 'S'}
                    </span>
                  </div>
                  {/* Vertical container showing contact account descriptions and truncated summaries */}
                  <div className="flex-1 min-w-0">
                    {/* Name block displaying bold contact labels */}
                    <div className="font-bold text-sm text-gray-800 truncate">
                      {thread.fullName || 'User'}
                    </div>
                    {/* Role badge showing if college manager */}
                    {thread.role === 'college_manager' && (
                      <div className="text-[9px] font-bold text-[#C9A84C] uppercase tracking-widest mt-0.5">
                        College Manager
                      </div>
                    )}
                    {/* Excerpt panel truncating message contents to remain within line boundaries */}
                    <div className="text-xs text-gray-500 truncate mt-0.5">
                      {/* Substring limits check for long strings with trailing dots */}
                      {thread.lastMessage && thread.lastMessage.body
                        ? (thread.lastMessage.body.length > 40
                          ? `${thread.lastMessage.body.substring(0, 40)}...`
                          : thread.lastMessage.body)
                        : 'No messages'}
                    </div>
                    {/* Timestamp element detail showing exact delivery moments */}
                    {thread.lastMessage && (
                      <div className="text-[10px] text-gray-400 font-semibold mt-1">
                        {new Date(thread.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                  </div>
                </div>
                {/* Conditional badge indicator overlay indicating unread counts */}
                {thread.unreadCount > 0 && (
                  <div className="w-5 h-5 rounded-full bg-[#C9A84C] flex items-center justify-center shrink-0 shadow-xs ml-2 select-none">
                    {/* Bold font rendering integer counts */}
                    <span className="text-white text-[10px] font-extrabold">
                      {thread.unreadCount}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </div>

        {/* RIGHT PANEL processing user chats dynamic logs interactions */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#FAF9F6]">
          {/* Standard block checks for unselected baseline state layouts */}
          {!activeThread ? (
            // Centered panel indicating unselected placeholder layouts.
            <div className="flex-1 flex flex-col items-center justify-center p-8 select-none">
              {/* Informative placeholder text display */}
              <p className="text-sm text-gray-400 font-semibold">
                {showNewMessageUI 
                  ? 'Select a recipient from the dropdown to start messaging' 
                  : 'Select a conversation to start messaging'}
              </p>
            </div>
          ) : (
            // Complete chat thread window rendering when partner selection exists.
            <div className="flex flex-col flex-1 overflow-hidden">
              {/* Header section presenting chosen counterpart profile properties */}
              <div className="p-4 border-b border-gray-150 bg-white flex items-center gap-3 shadow-xs select-none shrink-0">
                {/* Circular image monogram element */}
                <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center">
                  {/* First capitalized letter */}
                  <span className="text-white text-sm font-bold uppercase font-serif">
                    {activeThread.fullName ? activeThread.fullName.charAt(0) : 'S'}
                  </span>
                </div>
                {/* Alignment wrapper holding name data and dynamic system role tag */}
                <div>
                  {/* Full formatted contact companion name */}
                  <div className="font-bold text-gray-800 text-sm">{activeThread.fullName || 'User'}</div>
                  {/* Soft text descriptor subtitle indicator */}
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                    {showNewMessageUI && selectedStudent 
                      ? 'New Message' 
                      : activeThread.role === 'college_manager' ? 'College Manager' : 'Student Intern'}
                  </div>
                </div>
              </div>

              {/* Infinite list viewport panel framing conversation timelines */}
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
                {/* Checking transition loader indicator prior to thread paint */}
                {loadingMessages && (
                  // Center loader element description.
                  <p className="text-center text-sm text-gray-400 font-medium py-4">Loading messages...</p>
                )}
                {/* Mapping messages timelines dynamically inside message feed wrapper check */}
                {!loadingMessages && messages.map((msg) => {
                  // Determine message author by matching extracted storage ID vs message sender field.
                  const isHR = msg.senderId.toString() === activeUserId.toString(); // Boolean flag marking author role.
                  // Return formatted message balloons aligning right and left boundaries.
                  return (
                    <div
                      key={msg._id} // Database document key string.
                      className={`flex flex-col max-w-[70%] ${
                        isHR ? 'self-end items-end' : 'self-start items-start'
                      }`} // Push HR messages to right side alignment, student to the left side margins.
                    >
                      {/* Body balloon container styling corresponding elements */}
                      <div
                        className={`p-3 rounded-2xl text-sm leading-relaxed ${
                          isHR
                            ? 'bg-[#C9A84C] text-white rounded-br-none shadow-xs'
                            : 'bg-white text-gray-800 rounded-bl-none border border-gray-100 shadow-xs'
                        }`} // Golden rounded badge markup for sender, white shadow elements for student.
                      >
                        {/* Literal markup displaying plain text values */}
                        <p className="whitespace-pre-wrap">{msg.body}</p>
                      </div>
                      {/* Detail element describing metadata timeline underneath bubble */}
                      <span className="text-[9px] text-gray-400 font-bold mt-1 uppercase tracking-wider">
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })}
                {/* Automated scrolling marker reference component */}
                <div ref={bottomRef} />
              </div>

              {/* Interactive panel row enabling text entering and message submission */}
              <div className="p-4 border-t border-gray-150 bg-white shrink-0">
                {/* Horizontal form grouping text field with action submit prompt buttons */}
                <div className="flex gap-2 items-center">
                  {/* Structured keyboard field collecting input descriptions */}
                  <input
                    type="text" // Specify plain text inputs behavior.
                    value={newMessage} // Dynamic reactive bindings pointing to inputs state parameter.
                    onChange={(e) => setNewMessage(e.target.value)} // Track key input events.
                    onKeyDown={(e) => { // Support dispatcher upon pressing the Enter key.
                      if (e.key === 'Enter') {
                        handleSend(); // Invoke message transmission.
                      }
                    }}
                    placeholder="Type a message..." // Visual empty input indicator.
                    className="flex-1 text-sm text-gray-800 border border-gray-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#C9A84C] focus:border-transparent transition-all" // Input element styling decorators.
                  />
                  {/* Action click button forwarding active letters queue */}
                  <button
                    onClick={handleSend} // Interactive handler calling handleSend.
                    disabled={sending || !newMessage.trim()} // Prevent double execution and block on empty content logs.
                    className="bg-[#C9A84C] hover:bg-[#B7963A] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-widest px-5 py-2.5 rounded-lg transition-colors border-0 cursor-pointer shadow-xs select-none active:scale-98" // Golden color themes buttons.
                  >
                    {/* Conditionally swap text while operations transmit */}
                    {sending ? 'Sending' : 'Send'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default HRMessages; // Export HRMessages view default.
