// This page shows the College Manager's list of students with their result status.
import React, { useState, useEffect } from 'react'; // Import React standard hooks such as state and effects.
import { useNavigate } from 'react-router-dom'; // Import navigation hook for routing.
import { useAuth } from '../../context/AuthContext'; // Import custom AuthContext to read college manager credentials.
import DashboardLayout from '../../components/DashboardLayout'; // Import primary responsive layout wrapper framework.
import api from '../../utils/api'; // Import central configured Axios API router helper module.

// Create the functional component named CollegeManagerStudents.
const CollegeManagerStudents = () => { // Begin component definitions.
  const { user } = useAuth(); // Get user from useAuth to access role and details.
  const navigate = useNavigate(); // Get navigate function for programmatic navigation.
  
  // Create state variables to hold students data.
  const [students, setStudents] = useState([]); // empty array — list of students from this college.
  const [loading, setLoading] = useState(true); // true by default when component mounts.
  const [error, setError] = useState(''); // empty string to catch and display backend exception details.
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'pending_review', 'published'
  
  // Add a useEffect that runs once on mount to fetch students list.
  useEffect(() => { // Begin effect definition.
    const fetchStudents = async () => { // Create async function fetchStudents.
      try { // Start safety try block wrapper.
        setLoading(true); // Toggle on page loaders indicator.
        setError(''); // Reset error reporting trackers.
        const response = await api.get('/college-manager/my-students'); // Send GET to /college-manager/my-students using api.
        setStudents(response.data || []); // Set students to response.data array.
      } catch (err) { // Trap connection exceptions.
        console.error('Error fetching students:', err); // Log diagnostic tracers.
        setError('Could not load students list. Please refresh the page.'); // Set error message.
      } finally { // Finalize operations.
        setLoading(false); // Toggle off active page loading spinner variable.
      } // End try-catch block.
    }; // End fetchStudents helper.
    fetchStudents(); // Call fetchStudents.
  }, []); // Run exact single mount routine.
  
  // Helper function to determine if a student has a pending result
  const hasPendingResult = (student) => {
    // A result is pending if HR has published but college manager hasn't yet
    return student.resultStatus === 'pending_review';
  };
  
  // Helper function to determine if a student has a published result
  const hasPublishedResult = (student) => {
    // A result is published if college manager has approved it
    return student.resultStatus === 'published';
  };
  
  // Helper function to determine if a student has no result yet
  const hasNoResult = (student) => {
    // No result means HR hasn't published anything yet
    return student.resultStatus === 'no_result';
  };
  
  // Filter students based on selected filter
  const filteredStudents = students.filter(student => {
    if (filterStatus === 'pending_review') {
      return hasPendingResult(student);
    } else if (filterStatus === 'published') {
      return hasPublishedResult(student);
    }
    return true; // 'all' - show everyone
  });
  
  // Calculate counts for filter badges
  const pendingCount = students.filter(hasPendingResult).length;
  const publishedCount = students.filter(hasPublishedResult).length;
  
  // Handle row click to navigate to student detail
  const handleStudentClick = (studentId) => {
    navigate(`/college-manager/students/${studentId}`);
  };
  
  // Pre-calculate visual content to prevent React JSX compilation issues.
  let pageContent; // Define working display container.
  
  if (loading) { // If loading is active.
    pageContent = ( // Assign.
      <p className="text-center text-sm font-semibold text-gray-400 py-10 bg-white rounded-xl border border-gray-150" /* Active loader banner indicator */>
        Loading students list...
      </p>
    ); // Close assignment.
  } else if (error) { // If error occurs.
    pageContent = ( // Assign.
      <div className="p-4 bg-red-50 text-red-600 border border-red-150 rounded-xl font-medium text-sm mb-6" /* Error report wrap */>
        {error} {/* Print message. */}
      </div> // Close card wrapper.
    ); // Close assignment.
  } else { // Handle correct students values.
    pageContent = ( // Assign students content template structure.
      <div className="flex flex-col gap-6" /* Active content wrapper */>
        
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2 bg-white rounded-xl border border-gray-150 p-4" /* Filter tabs container */>
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${
              filterStatus === 'all' 
                ? 'bg-[#C9A84C] text-white' 
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            All Students ({students.length})
          </button>
          
          <button
            onClick={() => setFilterStatus('pending_review')}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${
              filterStatus === 'pending_review' 
                ? 'bg-[#C9A84C] text-white' 
                : 'bg-amber-50 text-[#C9A84C] hover:bg-amber-100 border border-[#C9A84C]/30'
            }`}
          >
            Pending Review ({pendingCount})
          </button>
          
          <button
            onClick={() => setFilterStatus('published')}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${
              filterStatus === 'published' 
                ? 'bg-green-600 text-white' 
                : 'bg-green-50 text-green-600 hover:bg-green-100 border border-green-200'
            }`}
          >
            Published ({publishedCount})
          </button>
        </div> {/* Close filter tabs. */}
        
        {/* Students Table/List */}
        {filteredStudents.length === 0 ? ( // If filtered list is empty.
          <div className="text-center text-sm font-semibold text-gray-400 py-16 bg-white rounded-xl border border-gray-150 select-none" /* Status message container */>
            {filterStatus === 'all' && 'No students found from your college.'}
            {filterStatus === 'pending_review' && 'No results pending review.'}
            {filterStatus === 'published' && 'No published results yet.'}
          </div> // Close message wrapper.
        ) : ( // Show the students table.
          <div className="bg-white rounded-xl shadow-xs border border-gray-150 overflow-hidden" /* Table wrapper */>
            
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto" /* Desktop table container */>
              <table className="w-full" /* Table element */>
                <thead className="bg-gray-50 border-b border-gray-150" /* Table header */>
                  <tr>
                    <th className="px-6 py-3 text-left text-[10px] font-extrabold text-gray-700 uppercase tracking-widest">Student</th>
                    <th className="px-6 py-3 text-left text-[10px] font-extrabold text-gray-700 uppercase tracking-widest">Status</th>
                    <th className="px-6 py-3 text-left text-[10px] font-extrabold text-gray-700 uppercase tracking-widest">Department</th>
                    <th className="px-6 py-3 text-left text-[10px] font-extrabold text-gray-700 uppercase tracking-widest">Result Status</th>
                    <th className="px-6 py-3 text-left text-[10px] font-extrabold text-gray-700 uppercase tracking-widest">Action</th>
                  </tr>
                </thead> {/* Close table header. */}
                
                <tbody className="divide-y divide-gray-100" /* Table body */>
                  {filteredStudents.map((student) => { // Map students array.
                    const isPending = hasPendingResult(student);
                    const isPublished = hasPublishedResult(student);
                    
                    return ( // Return table row.
                      <tr 
                        key={student.id} 
                        className="hover:bg-gray-50 transition-colors cursor-pointer" 
                        onClick={() => handleStudentClick(student.id)}
                      >
                        {/* Student Name & Photo */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {student.userId && student.userId.profilePhoto ? ( // Render image safely.
                              <img
                                src={student.userId.profilePhoto}
                                alt="Profile"
                                className="w-10 h-10 rounded-full object-cover border border-gray-200"
                                referrerPolicy="no-referrer"
                              />
                            ) : ( // Draw initial letter avatar.
                              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center border border-gray-200">
                                <span className="text-xs font-black text-gray-400 uppercase">
                                  {student.userId && student.userId.fullName ? student.userId.fullName[0] : 'S'}
                                </span>
                              </div>
                            )}
                            <div className="flex flex-col">
                              <span className="text-sm font-bold text-gray-800">
                                {student.userId ? student.userId.fullName : 'Unknown Student'}
                              </span>
                              <span className="text-xs text-gray-400">
                                {student.userId ? student.userId.email : ''}
                              </span>
                            </div>
                          </div>
                        </td>
                        
                        {/* Application Status */}
                        <td className="px-6 py-4">
                          <span className={`inline-block px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider rounded ${
                            student.status === 'approved' ? 'bg-green-50 text-green-700 border border-green-200' :
                            student.status === 'pending' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                            student.status === 'rejected' ? 'bg-red-50 text-red-700 border border-red-200' :
                            'bg-gray-50 text-gray-700 border border-gray-200'
                          }`}>
                            {student.status || 'Unknown'}
                          </span>
                        </td>
                        
                        {/* Current Department */}
                        <td className="px-6 py-4">
                          <span className="text-xs text-gray-600">
                            {student.currentDepartment || 'Not assigned'}
                          </span>
                        </td>
                        
                        {/* Result Status */}
                        <td className="px-6 py-4">
                          {isPublished ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider rounded bg-green-50 text-green-700 border border-green-200">
                              <span>✓</span> Published
                            </span>
                          ) : isPending ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider rounded bg-amber-50 text-[#C9A84C] border border-[#C9A84C]/30">
                              <span>⏳</span> Pending Review
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider rounded bg-gray-50 text-gray-500 border border-gray-200">
                              <span>—</span> No result yet
                            </span>
                          )}
                        </td>
                        
                        {/* Action Button */}
                        <td className="px-6 py-4">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStudentClick(student.id);
                            }}
                            className="text-xs font-bold text-[#C9A84C] hover:text-[#B7963A] uppercase tracking-wide transition-colors"
                          >
                            View Details →
                          </button>
                        </td>
                      </tr>
                    ); // End return.
                  })} {/* End map. */}
                </tbody> {/* Close table body. */}
              </table> {/* Close table. */}
            </div> {/* Close desktop table container. */}
            
            {/* Mobile Card View */}
            <div className="md:hidden flex flex-col divide-y divide-gray-100" /* Mobile cards container */>
              {filteredStudents.map((student) => { // Map students for mobile cards.
                const isPending = hasPendingResult(student);
                const isPublished = hasPublishedResult(student);
                
                return ( // Return mobile card.
                  <div 
                    key={student.id} 
                    className="p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => handleStudentClick(student.id)}
                  >
                    <div className="flex items-start gap-3">
                      {student.userId && student.userId.profilePhoto ? ( // Render image safely.
                        <img
                          src={student.userId.profilePhoto}
                          alt="Profile"
                          className="w-12 h-12 rounded-full object-cover border border-gray-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : ( // Draw initial letter avatar.
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center border border-gray-200 shrink-0">
                          <span className="text-sm font-black text-gray-400 uppercase">
                            {student.userId && student.userId.fullName ? student.userId.fullName[0] : 'S'}
                          </span>
                        </div>
                      )}
                      
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-800 truncate mb-1">
                          {student.userId ? student.userId.fullName : 'Unknown Student'}
                        </p>
                        <p className="text-xs text-gray-400 truncate mb-2">
                          {student.userId ? student.userId.email : ''}
                        </p>
                        
                        <div className="flex flex-wrap gap-2 mb-2">
                          {/* Application Status Badge */}
                          <span className={`inline-block px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider rounded ${
                            student.status === 'approved' ? 'bg-green-50 text-green-700 border border-green-200' :
                            student.status === 'pending' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                            student.status === 'rejected' ? 'bg-red-50 text-red-700 border border-red-200' :
                            'bg-gray-50 text-gray-700 border border-gray-200'
                          }`}>
                            {student.status || 'Unknown'}
                          </span>
                          
                          {/* Result Status Badge */}
                          {isPublished ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider rounded bg-green-50 text-green-700 border border-green-200">
                              <span>✓</span> Published
                            </span>
                          ) : isPending ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider rounded bg-amber-50 text-[#C9A84C] border border-[#C9A84C]/30">
                              <span>⏳</span> Pending
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider rounded bg-gray-50 text-gray-500 border border-gray-200">
                              <span>—</span> No result
                            </span>
                          )}
                        </div>
                        
                        {student.currentDepartment && (
                          <p className="text-xs text-gray-500 mb-2">
                            📍 {student.currentDepartment}
                          </p>
                        )}
                        
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStudentClick(student.id);
                          }}
                          className="text-xs font-bold text-[#C9A84C] hover:text-[#B7963A] uppercase tracking-wide transition-colors"
                        >
                          View Details →
                        </button>
                      </div>
                    </div>
                  </div>
                ); // End return mobile card.
              })} {/* End mobile map. */}
            </div> {/* Close mobile cards container. */}
            
          </div> // Close table wrapper.
        )}
        
      </div> // Close content wrapper.
    ); // Close assignment.
  } // Terminate conditionals check.
  
  // Now build the JSX output templates.
  return ( // Open main JSX return block coordinates.
    // Wrap in DashboardLayout with role from user.role and pageTitle My Students.
    <DashboardLayout role={user ? user.role : 'college_manager'} pageTitle="My Students"> {/* Render responsive template layout wrapper. */}
      {/* Outer wrapper panel box element */}
      <div className="flex flex-col select-none font-sans min-h-screen pb-12"> {/* Master page wrap. */}
        
        {/* TOP INTRO SUMMARY TITLE BAR */}
        <div className="mb-8"> {/* Separator margins wrap. */}
          <h2 className="text-2xl font-black text-gray-800 tracking-tight font-serif mb-1">My Students</h2> {/* Title. */}
          <p className="text-sm text-gray-500">
            View and manage students from your college. Click on a student to review and publish their final results.
          </p> {/* Subtitle context guidelines. */}
        </div> {/* Close intro summary section. */}
        
        {/* Render our safely computed dynamic page contents variable */}
        {pageContent} {/* Active dynamic content output viewport. */}
        
      </div> {/* Close master viewport dashboard wrap. */}
    </DashboardLayout> // Close layout.
  ); // Close elements layout.
}; // Close CollegeManagerStudents functional component scope.

export default CollegeManagerStudents; // Export CollegeManagerStudents as default.
