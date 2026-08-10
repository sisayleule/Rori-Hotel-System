// This page shows a student's full result to the college manager with option to publish to student.
// Last updated: 2026-08-09 12:35 PM - Fixed field names to match API
import React, { useState, useEffect } from 'react'; // Import React standard hooks.
import { useParams, useNavigate } from 'react-router-dom'; // Import routing hooks.
import { useAuth } from '../../context/AuthContext'; // Import custom AuthContext.
import DashboardLayout from '../../components/DashboardLayout'; // Import layout wrapper.
import api from '../../utils/api'; // Import API client.

// Create the functional component named CollegeManagerStudentDetail.
const CollegeManagerStudentDetail = () => { // Begin component definitions.
  const { user } = useAuth(); // Get user from useAuth.
  const { studentId } = useParams(); // Get studentId from URL params.
  const navigate = useNavigate(); // Get navigate function.
  
  // Create state variables.
  const [student, setStudent] = useState(null); // Student info object.
  const [result, setResult] = useState(null); // Final result object.
  const [scores, setScores] = useState([]); // Array of supervisor scores.
  const [loading, setLoading] = useState(true); // Loading state.
  const [error, setError] = useState(''); // Error message.
  const [publishing, setPublishing] = useState(false); // Publishing in progress.
  const [publishSuccess, setPublishSuccess] = useState(false); // Successfully published flag.
  
  // Fetch student result on mount.
  useEffect(() => { // Begin effect definition.
    const fetchStudentResult = async () => { // Create async function.
      try { // Start safety try block.
        setLoading(true); // Toggle on loader.
        setError(''); // Reset error.
        const response = await api.get(`/college-manager-student-result/${studentId}`); // Fetch result data.
        console.log('API Response:', response.data);
        console.log('Student object:', response.data.student);
        console.log('Student.user:', response.data.student?.user);
        setStudent(response.data.student); // Set student data.
        setResult(response.data.result); // Set result data.
        setScores(response.data.scores || []); // Set scores data.
      } catch (err) { // Trap connection exceptions.
        console.error('Error fetching student result:', err); // Log error.
        if (err.response && err.response.status === 404) {
          setError('No published result found for this student. HR must publish the result first before you can review it.');
        } else {
          setError('Could not load student result. Please try again.');
        }
      } finally { // Finalize operations.
        setLoading(false); // Toggle off loader.
      } // End try-catch block.
    }; // End fetchStudentResult.
    fetchStudentResult(); // Call function.
  }, [studentId]); // Re-run if studentId changes.
  
  // Handle publish to student action.
  const handlePublishToStudent = async () => { // Create async publish function.
    if (!window.confirm('Are you sure you want to publish this result to the student? Once published, the student will be able to view their scores and download their certificate.')) {
      return; // Exit if user cancels.
    }
    
    try { // Start safety try block.
      setPublishing(true); // Set publishing state.
      setError(''); // Clear any errors.
      await api.post(`/college-manager-publish-to-student/${studentId}`); // Call publish endpoint.
      setPublishSuccess(true); // Mark as successfully published.
      // Update local student state to reflect published status.
      setStudent(prev => ({
        ...prev,
        result_published_by_college: true
      }));
    } catch (err) { // Trap errors.
      console.error('Error publishing result:', err); // Log error.
      setError(err.response?.data?.message || 'Failed to publish result. Please try again.');
    } finally { // Finalize operations.
      setPublishing(false); // Turn off publishing state.
    } // End try-catch block.
  }; // End handlePublishToStudent.
  
  // Pre-calculate visual content.
  let pageContent; // Define display container.
  
  if (loading) { // If loading.
    pageContent = ( // Assign.
      <p className="text-center text-sm font-semibold text-gray-400 py-10 bg-white rounded-xl border border-gray-150">
        Loading student result...
      </p>
    );
  } else if (error && !student) { // If error and no student data.
    pageContent = ( // Assign.
      <div className="flex flex-col items-center gap-4">
        <div className="p-4 bg-red-50 text-red-600 border border-red-150 rounded-xl font-medium text-sm w-full">
          {error}
        </div>
        <button
          onClick={() => navigate('/college-manager/students')}
          className="text-xs font-bold text-[#C9A84C] hover:text-[#B7963A] uppercase tracking-wide transition-colors"
        >
          ← Back to Students List
        </button>
      </div>
    );
  } else if (student && !result) { // If student exists but no result.
    console.log('RENDER: student exists but no result. student.user:', student.user);
    pageContent = ( // Assign.
      <div className="flex flex-col gap-6">
        {/* Student Info Card */}
        <div className="bg-white rounded-xl shadow-xs border border-gray-150 p-6">
          <div className="flex items-center gap-4 mb-4">
            {student.user && student.user.profile_photo ? (
              <img
                src={student.user.profile_photo}
                alt="Profile"
                className="w-16 h-16 rounded-full object-cover border border-gray-200"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center border border-gray-200">
                <span className="text-lg font-black text-gray-400 uppercase">
                  {student.user && student.user.full_name ? student.user.full_name[0] : 'S'}
                </span>
              </div>
            )}
            <div>
              <h3 className="text-lg font-bold text-gray-800">
                {student.user ? student.user.full_name : 'Unknown Student'}
              </h3>
              <p className="text-sm text-gray-500">{student.user ? student.user.email : ''}</p>
            </div>
          </div>
        </div>
        
        {/* No Result Message */}
        <div className="flex flex-col items-center justify-center py-16 px-6 max-w-lg mx-auto text-center bg-white border border-gray-100 rounded-xl shadow-xs">
          <span className="text-5xl mb-4 block">⏳</span>
          <h2 className="text-xl font-bold text-gray-800 mb-3">No Result Available Yet</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            HR has not published a final result for this student yet. Results will appear here once HR completes the evaluation and publishes the scores.
          </p>
        </div>
        
        <button
          onClick={() => navigate('/college-manager/students')}
          className="text-xs font-bold text-[#C9A84C] hover:text-[#B7963A] uppercase tracking-wide transition-colors self-center"
        >
          ← Back to Students List
        </button>
      </div>
    );
  } else if (student && result) { // If both student and result exist.
    console.log('RENDER: Both student and result exist. student.user:', student.user);
    const isAlreadyPublished = student.result_published_by_college === true || publishSuccess;
    
    pageContent = ( // Assign result display.
      <div className="flex flex-col gap-6">
        
        {/* Student Info Header Card */}
        <div className="bg-white rounded-xl shadow-xs border border-gray-150 p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4">
              {student.user && student.user.profile_photo ? (
                <img
                  src={student.user.profile_photo}
                  alt="Profile"
                  className="w-16 h-16 rounded-full object-cover border border-gray-200"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center border border-gray-200">
                  <span className="text-lg font-black text-gray-400 uppercase">
                    {student.user && student.user.full_name ? student.user.full_name[0] : 'S'}
                  </span>
                </div>
              )}
              <div>
                <h3 className="text-lg font-bold text-gray-800">
                  {student.user ? student.user.full_name : 'Unknown Student'}
                </h3>
                <p className="text-sm text-gray-500">{student.user ? student.user.email : ''}</p>
                <p className="text-xs text-gray-400 mt-1">{student.college_name}</p>
              </div>
            </div>
            
            {/* Publication Status Badge */}
            <div>
              {isAlreadyPublished ? (
                <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider rounded-lg bg-green-50 text-green-700 border border-green-200">
                  <span>✓</span> Published to Student
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider rounded-lg bg-amber-50 text-[#C9A84C] border border-[#C9A84C]/30">
                  <span>⏳</span> Awaiting Your Approval
                </span>
              )}
            </div>
          </div>
        </div>
        
        {/* Success Message after Publishing */}
        {publishSuccess && (
          <div className="p-4 bg-green-50 text-green-700 border border-green-200 rounded-xl font-medium text-sm text-center">
            ✓ Result successfully published to student! They can now view their scores and download their certificate.
          </div>
        )}
        
        {/* Error Message */}
        {error && (
          <div className="p-4 bg-red-50 text-red-600 border border-red-150 rounded-xl font-medium text-sm">
            {error}
          </div>
        )}
        
        {/* Overall Score Card - Reusing StudentResults style */}
        <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-8 text-center flex flex-col items-center justify-center">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#C9A84C] mb-2 block">
            Final Internship Score
          </span>
          <h1 className="font-serif text-5xl md:text-6xl font-black text-[#C9A84C] block mb-4">
            {result.overall_score} <span className="text-sm font-sans font-bold text-gray-400">out of 100</span>
          </h1>
          <div className="inline-flex items-center gap-1.5 bg-[#C9A84C]/10 text-[#C9A84C] font-extrabold text-xs px-3.5 py-1.5 rounded-full border border-[#C9A84C]/20 uppercase tracking-wider mb-4">
            ⭐ Best Department: {result.best_department}
          </div>
          <span className="text-[10px] text-gray-400 mt-2 font-bold uppercase tracking-wider">
            Published by HR: {new Date(result.published_at || result.created_at).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </span>
        </div>
        
        {/* Achievement Badges - Reusing StudentResults style */}
        {result.badges && result.badges.length > 0 && (
          <div className="bg-gradient-to-br from-[#FFF8E7] to-white rounded-xl shadow-xs border border-[#C9A84C]/30 p-6">
            <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span className="text-lg">🏆</span>
              <span>Achievement Badges</span>
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {result.badges.map((badge, index) => (
                <div
                  key={index}
                  className="bg-white rounded-lg p-4 border-2 transition-all duration-300 hover:shadow-md hover:-translate-y-1 cursor-default"
                  style={{ borderColor: badge.color || '#C9A84C' }}
                >
                  <div className="text-3xl mb-2 text-center">
                    {badge.emoji || '🏅'}
                  </div>
                  <h4
                    className="text-xs font-extrabold uppercase tracking-wider text-center mb-1"
                    style={{ color: badge.color || '#C9A84C' }}
                  >
                    {badge.name}
                  </h4>
                  <p className="text-[10px] text-gray-600 text-center leading-relaxed font-medium">
                    {badge.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* Department Scores Section */}
        <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-widest">
          Department Scores
        </h3>
        
        <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-6 flex flex-col space-y-4">
          {scores && scores.length > 0 ? (
            scores.map((score, index) => (
              <div key={index} className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-gray-800">{score.department}</span>
                  <span className="text-sm font-black text-[#C9A84C]">{score.score}/100</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-[#C9A84C] h-full rounded-full transition-all duration-500"
                    style={{ width: `${score.score}%` }}
                  />
                </div>
                {score.comments && (
                  <p className="text-xs text-gray-500 italic mt-1">"{score.comments}"</p>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-gray-400 text-center py-4">No department scores available</p>
          )}
        </div>
        
        {/* HR General Feedback */}
        {result.hr_general_feedback && (
          <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-6">
            <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-widest mb-3">
              HR General Feedback
            </h3>
            <p className="text-sm text-gray-700 leading-relaxed">
              {result.hr_general_feedback}
            </p>
          </div>
        )}
        
        {/* Publish to Student Section */}
        <div className="bg-white rounded-xl shadow-xs border border-gray-150 p-6">
          <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-widest mb-3">
            Publication Control
          </h3>
          
          {isAlreadyPublished ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <span className="text-4xl">✅</span>
              <p className="text-sm text-gray-600 text-center">
                This result has been published to the student. They can view their scores and download their certificate.
              </p>
              {student.college_published_at && (
                <p className="text-xs text-gray-400">
                  Published on: {new Date(student.college_published_at).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="bg-[#FFF8E7] border border-[#C9A84C]/30 rounded-lg p-4">
                <p className="text-xs text-gray-700 leading-relaxed">
                  <strong>⚠️ Important:</strong> Once you publish this result to the student, they will immediately be able to view their final scores and download their certificate. This action cannot be undone.
                </p>
              </div>
              
              <button
                onClick={handlePublishToStudent}
                disabled={publishing}
                className="bg-[#C9A84C] hover:bg-[#B7963A] disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-bold uppercase tracking-widest px-6 py-3 rounded-lg transition-colors border-0 cursor-pointer w-full md:w-auto"
              >
                {publishing ? 'Publishing...' : '✓ Publish to Student'}
              </button>
            </div>
          )}
        </div>
        
        {/* Back Button */}
        <button
          onClick={() => navigate('/college-manager/students')}
          className="text-xs font-bold text-[#C9A84C] hover:text-[#B7963A] uppercase tracking-wide transition-colors self-center"
        >
          ← Back to Students List
        </button>
        
      </div>
    );
  }
  
  // Build JSX output.
  return (
    <DashboardLayout role={user ? user.role : 'college_manager'} pageTitle="Student Result Review">
      <div className="flex flex-col select-none font-sans min-h-screen pb-12">
        
        {/* Page Header */}
        <div className="mb-8">
          <h2 className="text-2xl font-black text-gray-800 tracking-tight font-serif mb-1">
            Student Result Review
          </h2>
          <p className="text-sm text-gray-500">
            Review the student's final internship result and publish it when ready.
          </p>
        </div>
        
        {/* Dynamic Content */}
        {pageContent}
        
      </div>
    </DashboardLayout>
  );
};

export default CollegeManagerStudentDetail;


