// This page shows supervisors the full profile of one student in their department and lets them submit evaluation scores.
// Reuses HR's HRApplicationDetail structure but removes HR-only actions (approve/reject/ban/move department).
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

const SupervisorStudentDetail = () => {
  const { id: studentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // State variables
  const [student, setStudent] = useState(null);
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [existingScore, setExistingScore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // Score form fields
  const [technicalSkills, setTechnicalSkills] = useState('');
  const [communication, setCommunication] = useState('');
  const [teamwork, setTeamwork] = useState('');
  const [professionalism, setProfessionalism] = useState('');
  const [comments, setComments] = useState('');

  // Fetch student details on mount
  useEffect(() => {
    const fetchStudentDetail = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await api.get(`/scores-my-students-detail/${studentId}`);
        setStudent(response.data.student);
        setScoreSubmitted(response.data.scoreSubmitted);
        setExistingScore(response.data.existingScore);
        
        // If score already exists, populate form with existing values
        if (response.data.existingScore) {
          setTechnicalSkills(response.data.existingScore.technicalSkills);
          setCommunication(response.data.existingScore.communication);
          setTeamwork(response.data.existingScore.teamwork);
          setProfessionalism(response.data.existingScore.professionalism);
          setComments(response.data.existingScore.comments || '');
        }
      } catch (err) {
        console.error('Failed to load student details:', err);
        setError('Could not load student profile. Please go back and try again.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchStudentDetail();
  }, [studentId]);

  // Handle score submission
  const handleSubmitScore = async () => {
    try {
      // Validate all sub-scores are provided
      if (!technicalSkills || !communication || !teamwork || !professionalism) {
        setActionError('Please enter all 4 sub-scores (technical skills, communication, teamwork, professionalism)');
        return;
      }
      
      // Convert to numbers and validate range
      const tech = Number(technicalSkills);
      const comm = Number(communication);
      const team = Number(teamwork);
      const prof = Number(professionalism);
      
      if (isNaN(tech) || tech < 0 || tech > 100) {
        setActionError('Technical skills score must be between 0 and 100');
        return;
      }
      if (isNaN(comm) || comm < 0 || comm > 100) {
        setActionError('Communication score must be between 0 and 100');
        return;
      }
      if (isNaN(team) || team < 0 || team > 100) {
        setActionError('Teamwork score must be between 0 and 100');
        return;
      }
      if (isNaN(prof) || prof < 0 || prof > 100) {
        setActionError('Professionalism score must be between 0 and 100');
        return;
      }
      
      // Calculate overall score
      const overallScore = Number(((tech + comm + team + prof) / 4).toFixed(1));
      
      setActionError('');
      setSubmitting(true);
      
      await api.post('/scores-submit', {
        studentId: studentId,
        score: overallScore,
        technicalSkills: tech,
        communication: comm,
        teamwork: team,
        professionalism: prof,
        comments: comments
      });
      
      setActionSuccess('Score submitted and locked successfully! Your evaluation has been saved.');
      setScoreSubmitted(true);
      
    } catch (err) {
      console.error('Failed to submit score:', err);
      setActionError(err.response?.data?.message || 'Failed to submit score. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return 'Not Available';
    return new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <DashboardLayout role={user?.role || 'supervisor_fo'} pageTitle="Student Detail">
      <div className="max-w-4xl mx-auto flex flex-col font-sans select-none">
        
        {/* Back button */}
        <button
          onClick={() => navigate('/supervisor/dashboard')}
          className="inline-flex items-center gap-2 text-xs font-extrabold text-gray-400 uppercase tracking-widest mb-6 self-start hover:text-[#C9A84C] transition-all duration-300 cursor-pointer"
        >
          ← Back to Students
        </button>

        {/* Loading state */}
        {loading && (
          <div className="flex items-center justify-center py-24 bg-white border border-gray-100 rounded-xl shadow-xs">
            <p className="text-xs font-extrabold uppercase tracking-widest text-gray-400">
              Loading student profile...
            </p>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="p-5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-extrabold uppercase tracking-widest mb-4 text-center">
            {error}
          </div>
        )}

        {/* Student detail display */}
        {!loading && !error && student && (
          <div className="flex flex-col space-y-6">
            
            {/* Profile card */}
            <div className="bg-white rounded-xl border border-gray-150 p-6 md:p-8 flex flex-col md:flex-row gap-6 md:gap-8 items-center md:items-start shadow-xs">
              
              {/* Profile photo */}
              <div className="w-28 h-28 rounded-xl overflow-hidden bg-gray-100 flex items-center justify-center shrink-0 border border-gray-200 shadow-2xs">
                {student.profilePhoto ? (
                  <img
                    src={student.profilePhoto}
                    alt={student.userId?.fullName || 'Student Avatar'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl font-serif font-black text-gray-400 text-center uppercase select-none">
                    {(student.userId?.fullName || 'S').charAt(0)}
                  </span>
                )}
              </div>

              {/* Student info */}
              <div className="flex-1 flex flex-col space-y-3.5 text-center md:text-left">
                <h1 className="font-serif text-2xl font-black text-gray-900 leading-tight">
                  {student.userId?.fullName || 'Student Profile'}
                </h1>

                <div className="flex items-center justify-center md:justify-start">
                  <span className="bg-[#C9A84C] text-gray-900 border border-[#C9A84C]/30 text-xs font-extrabold uppercase tracking-wider px-3.5 py-1.5 rounded-full">
                    {student.currentDepartment || 'Current Department'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs font-medium text-gray-500 pt-3 border-t border-gray-100">
                  <div>
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 block mb-0.5">University</span>
                    <span className="font-bold text-gray-800 text-sm">{student.universityName || 'Not Set'}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 block mb-0.5">Student ID Number</span>
                    <span className="font-mono text-gray-700 text-sm font-semibold">{student.studentIdNumber || 'Not Associated'}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 block mb-0.5">Email Address</span>
                    <span className="font-semibold text-gray-700 text-sm">{student.userId?.email || 'No email'}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 block mb-0.5">Department Preference</span>
                    <span className="font-extrabold text-[#C9A84C] text-sm uppercase">{student.departmentPreference || 'None'}</span>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400 block mb-0.5">Internship Period</span>
                    <span className="font-medium text-gray-650 text-sm">
                      {formatDate(student.startDate)} - {formatDate(student.endDate)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Evaluation Score Section */}
            <div className="bg-white rounded-xl border border-gray-150 p-6 md:p-8 flex flex-col space-y-6 shadow-xs">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                Performance Evaluation
              </h3>

              {/* Action alerts */}
              {actionSuccess && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold uppercase tracking-widest rounded-xl text-center shadow-2xs">
                  {actionSuccess}
                </div>
              )}

              {actionError && (
                <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs font-extrabold uppercase tracking-widest rounded-xl text-center shadow-2xs">
                  {actionError}
                </div>
              )}

              {scoreSubmitted ? (
                // Score already submitted
                <div className="p-6 bg-emerald-50 rounded-lg border border-emerald-100 text-center flex flex-col items-center justify-center font-sans">
                  <span className="text-2xl mb-2 block">✅</span>
                  <span className="text-sm font-bold text-emerald-700 block mb-1">Score Submitted and Locked</span>
                  <span className="text-xs text-emerald-600 font-semibold italic">
                    Your evaluation has been recorded and cannot be modified
                  </span>
                  
                  {/* Show submitted score details if available */}
                  {existingScore && (
                    <div className="mt-4 pt-4 border-t border-emerald-200 w-full">
                      <div className="grid grid-cols-2 gap-3 text-left">
                        <div>
                          <span className="text-[10px] uppercase font-extrabold text-emerald-600 block mb-0.5">Technical Skills</span>
                          <span className="text-lg font-bold text-emerald-800">{existingScore.technicalSkills}/100</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-extrabold text-emerald-600 block mb-0.5">Communication</span>
                          <span className="text-lg font-bold text-emerald-800">{existingScore.communication}/100</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-extrabold text-emerald-600 block mb-0.5">Teamwork</span>
                          <span className="text-lg font-bold text-emerald-800">{existingScore.teamwork}/100</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-extrabold text-emerald-600 block mb-0.5">Professionalism</span>
                          <span className="text-lg font-bold text-emerald-800">{existingScore.professionalism}/100</span>
                        </div>
                      </div>
                      <div className="mt-3 p-3 bg-white rounded border border-emerald-200">
                        <span className="text-[10px] uppercase font-extrabold text-emerald-600 block mb-1">Overall Score</span>
                        <span className="text-2xl font-extrabold text-emerald-800">{existingScore.score}/100</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                // Score submission form
                <div className="flex flex-col gap-4">
                  {/* Info banner */}
                  <div className="bg-[#FFF8E7] border border-[#C9A84C]/30 rounded-lg p-3">
                    <p className="text-[10px] text-gray-700 font-semibold leading-relaxed">
                      📊 <strong>Evaluation System:</strong> Rate the student in 4 key areas (0-100). The overall score will be calculated automatically as the average.
                    </p>
                  </div>

                  {/* Technical Skills */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-700 font-bold uppercase tracking-wide">1. Technical Skills (0-100)</label>
                    <p className="text-[9px] text-gray-500 mb-1">Job-specific skills and competency in department tasks</p>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={technicalSkills}
                      onChange={(e) => setTechnicalSkills(e.target.value)}
                      className="border border-gray-300 rounded px-3 py-1.5 text-xs text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#C9A84C] w-[120px]"
                      placeholder="e.g. 85"
                    />
                  </div>

                  {/* Communication */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-700 font-bold uppercase tracking-wide">2. Communication (0-100)</label>
                    <p className="text-[9px] text-gray-500 mb-1">Verbal, written, and interpersonal communication abilities</p>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={communication}
                      onChange={(e) => setCommunication(e.target.value)}
                      className="border border-gray-300 rounded px-3 py-1.5 text-xs text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#C9A84C] w-[120px]"
                      placeholder="e.g. 90"
                    />
                  </div>

                  {/* Teamwork */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-700 font-bold uppercase tracking-wide">3. Teamwork (0-100)</label>
                    <p className="text-[9px] text-gray-500 mb-1">Collaboration with colleagues and other departments</p>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={teamwork}
                      onChange={(e) => setTeamwork(e.target.value)}
                      className="border border-gray-300 rounded px-3 py-1.5 text-xs text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#C9A84C] w-[120px]"
                      placeholder="e.g. 88"
                    />
                  </div>

                  {/* Professionalism */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-700 font-bold uppercase tracking-wide">4. Professionalism (0-100)</label>
                    <p className="text-[9px] text-gray-500 mb-1">Punctuality, attitude, dress code, and work ethic</p>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={professionalism}
                      onChange={(e) => setProfessionalism(e.target.value)}
                      className="border border-gray-300 rounded px-3 py-1.5 text-xs text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#C9A84C] w-[120px]"
                      placeholder="e.g. 92"
                    />
                  </div>

                  {/* Calculated overall score display */}
                  {technicalSkills && communication && teamwork && professionalism && (
                    <div className="bg-gradient-to-r from-[#FFF8E7] to-white border-2 border-[#C9A84C] rounded-lg p-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Calculated Overall Score:</span>
                      <span className="text-2xl font-black text-[#C9A84C]">
                        {((Number(technicalSkills) + Number(communication) + Number(teamwork) + Number(professionalism)) / 4).toFixed(1)}/100
                      </span>
                    </div>
                  )}

                  {/* Comments */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">General Comments</label>
                    <textarea
                      rows="3"
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      className="border border-gray-300 rounded px-3 py-1.5 text-xs text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#C9A84C] w-full resize-none leading-relaxed"
                      placeholder="Write your observations about this student's overall performance..."
                    />
                  </div>

                  {/* Warning text */}
                  <p className="text-[10px] text-gray-400 font-medium italic leading-relaxed text-left select-none">
                    Once submitted, your scores are permanently locked and cannot be changed. Please review all 4 sub-scores carefully before submitting.
                  </p>

                  {/* Submit button */}
                  <button
                    onClick={handleSubmitScore}
                    disabled={submitting}
                    className="bg-[#C9A84C] hover:bg-[#B7963A] disabled:bg-gray-200 text-white disabled:text-gray-400 text-xs font-bold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors border-0 self-start cursor-pointer select-none disabled:cursor-not-allowed"
                  >
                    {submitting ? 'Submitting...' : 'Submit Score'}
                  </button>
                </div>
              )}
            </div>

            {/* Rotation progress display */}
            {student.departmentRotationOrder && student.departmentRotationOrder.length === 4 && (
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">
                  Department Rotation Progress
                </h4>

                {/* Progress indicators */}
                <div className="flex items-center justify-between mb-4 relative">
                  {/* Connecting line */}
                  <div className="absolute top-6 left-0 right-0 h-0.5 bg-gray-200 z-0" style={{ marginLeft: '24px', marginRight: '24px' }}></div>

                  {student.departmentRotationOrder.map((dept, index) => {
                    const isCompleted = student.completedDepartments && student.completedDepartments.includes(dept);
                    const isCurrent = student.currentDepartment === dept;
                    const isUpcoming = !isCompleted && !isCurrent;

                    return (
                      <div key={index} className="flex flex-col items-center relative z-10 flex-1">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm mb-2 border-2 ${
                          isCompleted ? 'bg-emerald-500 border-emerald-600 text-white' :
                          isCurrent ? 'bg-[#C9A84C] border-[#b59540] text-gray-900' :
                          'bg-gray-200 border-gray-300 text-gray-500'
                        }`}>
                          {isCompleted ? '✓' : index + 1}
                        </div>
                        <span className={`text-[10px] font-extrabold uppercase tracking-wider text-center ${
                          isCompleted ? 'text-emerald-700' :
                          isCurrent ? 'text-[#C9A84C]' :
                          'text-gray-400'
                        }`}>
                          {dept}
                        </span>
                        <span className="text-[9px] text-gray-400 mt-1">
                          {isCompleted ? 'Completed' : isCurrent ? 'In Progress' : 'Upcoming'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        )}

      </div>
    </DashboardLayout>
  );
};

export default SupervisorStudentDetail;
