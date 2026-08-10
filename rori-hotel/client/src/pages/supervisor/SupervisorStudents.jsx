// This page shows supervisors a list of all students currently assigned to their department.
// It provides filtering and the ability to click into each student's full profile.
import React, { useState, useEffect } from 'react'; // Import state and dynamic effect life cycle hooks.
// Import the standard React Router navigate driver hook.
import { useNavigate } from 'react-router-dom'; // Load traversal commands libraries.
// Import the core DashboardLayout wrapping parent frame.
import DashboardLayout from '../../components/DashboardLayout'; // Fetch common nested dashboard parent layout components.
// Import the Axios middleware instance.
import api from '../../utils/api'; // Load unified client-side network querying driver instances.
// Import the useAuth hook to get current user's role.
import { useAuth } from '../../context/AuthContext'; // Load authentication context functionality.

// Create a functional component called SupervisorStudents.
const SupervisorStudents = () => { // Begin functional component declaration.
  // students state stores the complete array list of students assigned to this supervisor's department.
  const [students, setStudents] = useState([]); // Initialize student logs state to empty array.
  // loading state tracking indicator representing background fetching state.
  const [loading, setLoading] = useState(true); // Place initial loading status to standard true conditions.
  // error state saves failure alert messages from database or connection limits.
  const [error, setError] = useState(''); // Keep target fallback message string empty initially.

  // Get the navigate function from useNavigate.
  const navigate = useNavigate(); // Initialize routing instantiator hook.
  // Get the current user from context.
  const { user } = useAuth(); // Resolve authentication context parameters.

  // Add a useEffect that runs once on mount to load initial records.
  useEffect(() => { // Start page bootstrapping reactions.
    const fetchStudents = async () => { // Declare an asynchronous data loader function.
      try { // Start error trapping context.
        const response = await api.get('/scores-my-students'); // Send GET to /scores-my-students using api.get.
        setStudents(response.data); // Backend now returns flat array of student objects directly.
      } catch (err) { // Trap execution failure.
        console.error('Failed to load students list:', err); // Log details onto diagnostic console.
        setError('Could not load student list. Please refresh the page.'); // Update user error state message.
      } finally { // Finalize operations sequence.
        setLoading(false); // Disable screen loading loader.
      } // Complete try catch block.
    }; // Terminate fetchStudents declaration.

    fetchStudents(); // Call fetch subroutines immediately on start.
  }, []); // Run effect exactly once on mount.

  // Create handleViewProfile function to route user to student details screens.
  const handleViewProfile = (studentId) => { // Accept student database key parameter.
    navigate(`/supervisor/students/${studentId}`); // Navigate to the target page with student identifier.
  }; // Terminate view detail action handlers.

  // Define backend uploads prefix for file viewing.
  const backendServerUrl = `${window.location.origin}/`; // Set fallback backend base attachment links.

  // Determine supervisor's department from role.
  const getDepartmentName = () => { // Create helper function to extract department name.
    if (!user || !user.role) return 'Department'; // Return fallback if no user or role.
    const roleMap = { // Map role codes to display names.
      'supervisor_fo': 'Front Office',
      'supervisor_hk': 'Housekeeping',
      'supervisor_kt': 'Kitchen',
      'supervisor_fb': 'F&B Service'
    };
    return roleMap[user.role] || 'Department'; // Return mapped name or fallback.
  }; // Close helper function.

  return ( // Start returning JSX layout.
    <DashboardLayout role={user?.role} pageTitle="Students"> 
      
      {/* SECTION ONE — Page header and stats row */}
      <div className="flex flex-col font-sans select-none"> 
        
        {/* Main section typography header */}
        <h2 className="text-2xl font-serif font-black text-gray-900 mb-2"> 
          My Students 
        </h2> 
        
        {/* Department subtitle */}
        <p className="text-sm text-gray-600 font-semibold mb-6">
          {getDepartmentName()} Department
        </p>

        {/* Quick telemetry indices stats cards grid row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8"> 
          
          {/* Card one: Total students count */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-all duration-300 flex flex-col items-center justify-center text-center shadow-2xs"> 
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">Total Students</span> 
            <span className="text-3xl font-serif font-black text-gray-900">{students.length}</span> 
          </div> 

          {/* Card two: Students with scores count */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-all duration-300 flex flex-col items-center justify-center text-center shadow-2xs"> 
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">Evaluated</span> 
            <span className="text-3xl font-serif font-black text-emerald-600">
              {students.filter(s => s.supervisorScore !== null && s.supervisorScore !== undefined).length}
            </span> 
          </div> 

          {/* Card three: Pending evaluation count */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-all duration-300 flex flex-col items-center justify-center text-center shadow-2xs"> 
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">Pending</span> 
            <span className="text-3xl font-serif font-black text-amber-500">
              {students.filter(s => s.supervisorScore === null || s.supervisorScore === undefined).length}
            </span> 
          </div> 

        </div> 

        {/* SECTION TWO — Students visual rendering table board */}
        <div className="flex flex-col mt-2"> 
          
          {/* Conditional loading UI block */}
          {loading && ( // Check if network elements are being read.
            <div className="flex items-center justify-center py-16"> 
              <p className="text-sm font-semibold tracking-wider uppercase text-gray-400"> 
                Loading students... 
              </p> 
            </div> // Terminate loading box.
          )} 

          {/* Conditional diagnostic error banner */}
          {!loading && error && ( // Evaluate if network operations raised faults.
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm font-semibold mb-4 text-center"> 
              {error} 
            </div> // Terminate error alert.
          )} 

          {/* Conditional empty fallback notifications banner */}
          {!loading && !error && students.length === 0 && ( // Evaluate if matching results are empty.
            <div className="bg-white border border-gray-100 rounded-xl p-12 text-center shadow-2xs"> 
              <p className="text-sm font-semibold text-gray-400"> 
                No students assigned to your department yet. 
              </p> 
            </div> // Terminate fallback warning container.
          )} 

          {/* Main Students Table display mapping */}
          {!loading && !error && students.length > 0 && ( // Create grid box only if students load successfully.
            <div className="bg-white rounded-xl shadow-xs border border-gray-150 overflow-hidden w-full"> 
              
              {/* Horizontal rolling wrapper */}
              <div className="overflow-x-auto"> 
                
                {/* Table element */}
                <table className="w-full text-left border-collapse select-none"> 
                  
                  {/* Table headers */}
                  <thead> 
                    <tr className="bg-[#faf8f5] border-b border-gray-150 text-[10px] font-black uppercase tracking-wider text-gray-500"> 
                      <th className="px-5 py-4">Name</th> 
                      <th className="px-5 py-4">University</th> 
                      <th className="px-5 py-4">Student ID</th> 
                      <th className="px-5 py-4 text-center">Evaluation Score</th> 
                      <th className="px-5 py-4 text-center">Action</th> 
                    </tr> 
                  </thead> 
                  
                  {/* Table records looping context */}
                  <tbody> 
                    {students.map((student) => { // Render each row.
                      const userAccount = student.userId || {}; // Safely read populated user metadata.
                      const studentName = userAccount.fullName || 'Anonymous Student'; // Extract name values.
                      
                      return ( // Process HTML table rows.
                        <tr 
                          key={student._id} 
                          className="border-b border-gray-100 transition-colors duration-200 hover:bg-[#faf8f5]/45 text-sm"
                        > 
                          
                          {/* Name column centering avatar photos */}
                          <td className="px-5 py-4 flex items-center gap-3"> 
                            
                            {/* Round avatar wrapper */}
                            <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-100 flex items-center justify-center shrink-0 border border-gray-200"> 
                              {student.profilePhoto ? ( // Check if student has uploaded avatar photo.
                                <img 
                                  src={student.profilePhoto.startsWith('http') ? student.profilePhoto : `${backendServerUrl}${student.profilePhoto}`} // Target backend files paths or Cloudinary.
                                  alt={studentName} // Render helpful labels.
                                  referrerPolicy="no-referrer" // Add standard iframe reference headers.
                                  className="w-full h-full object-cover" 
                                /> 
                              ) : ( // Render fallback abbreviation badge.
                                <span className="text-xs font-extrabold text-gray-500 text-center select-none uppercase"> 
                                  {studentName.charAt(0)} 
                                </span> 
                              )} 
                            </div> 

                            {/* Standard student fullname */}
                            <span className="font-bold text-gray-800 leading-tight"> 
                              {studentName} 
                            </span> 

                          </td> 

                          {/* University title cell */}
                          <td className="px-5 py-4 font-medium text-gray-600"> 
                            {student.universityName || 'N/A'} 
                          </td> 

                          {/* Student ID cell */}
                          <td className="px-5 py-4 font-mono text-gray-500 text-xs font-semibold"> 
                            {student.studentId || 'N/A'} 
                          </td> 

                          {/* Evaluation score cell */}
                          <td className="px-5 py-4 text-center"> 
                            {student.supervisorScore !== null && student.supervisorScore !== undefined ? (
                              <span className="inline-flex items-center justify-center bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold px-3 py-1.5 rounded-full">
                                {student.supervisorScore}/100
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                                Not Evaluated
                              </span>
                            )}
                          </td> 

                          {/* Inspection trigger operations cell */}
                          <td className="px-5 py-4 text-center"> 
                            <button 
                              onClick={() => handleViewProfile(student._id)} // Navigate on clicks actions.
                              className="bg-[#C9A84C] hover:bg-[#b59540] text-[#12110e] text-[10px] font-extrabold uppercase tracking-widest px-3.5 py-2 rounded-xl transition-all duration-300 shadow-2xs hover:shadow-xs cursor-pointer select-none" 
                            > 
                              View Profile 
                            </button> 
                          </td> 

                        </tr> 
                      ); // Terminate single rows layout markup mapping.
                    })} 
                  </tbody> 

                </table> 
                
              </div> 
              
            </div> // Terminate table border wrapper.
          )} 

        </div> 
        
      </div> 

    </DashboardLayout> 
  ); // Terminate JSX returns.
}; // Close functional component.

export default SupervisorStudents; // Export supervisor students list component as default.
