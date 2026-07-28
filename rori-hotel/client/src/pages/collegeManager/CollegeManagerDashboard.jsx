import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import DashboardLayout from '../../components/DashboardLayout';
import api from '../../utils/api';

const CollegeManagerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await api.get('/college-manager/statistics');
        setStats(response.data);
      } catch (err) {
        console.error('Error fetching statistics:', err);
        setError('Could not load dashboard statistics. Please refresh the page.');
      } finally {
        setLoading(false);
      }
    };
    fetchStatistics();
  }, []);
  
  let dashboardContent;
  
  if (loading) {
    dashboardContent = (
      <p className="text-center text-sm font-semibold text-gray-400 py-10 bg-white rounded-xl border border-gray-150">
        Loading dashboard statistics...
      </p>
    );
  } else if (error) {
    dashboardContent = (
      <div className="p-4 bg-red-50 text-red-600 border border-red-150 rounded-xl font-medium text-sm mb-6">
        {error}
      </div>
    );
  } else if (stats) {
    dashboardContent = (
      <div className="flex flex-col gap-6">
        
        {/* SECTION ONE — Main Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* Card 1: Total Students */}
          <div className="bg-white rounded-xl shadow-xs border border-gray-150 p-6 text-center select-none hover:border-[#C9A84C]/50 transition-colors">
            <span className="text-4xl font-black text-gray-800 font-serif block mb-2">{stats.totalStudents}</span>
            <span className="text-xs text-gray-500 font-extrabold uppercase tracking-widest block">Total Students</span>
            <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">Students from {stats.collegeName}</p>
          </div>
          
          {/* Card 2: Published Results */}
          <div className="bg-white rounded-xl shadow-xs border border-gray-150 p-6 text-center select-none hover:border-green-500/50 transition-colors">
            <span className="text-4xl font-black text-green-600 font-serif block mb-2">{stats.publishedResults}</span>
            <span className="text-xs text-green-600 font-extrabold uppercase tracking-widest block">Published Results</span>
            <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">Results visible to students</p>
          </div>
          
          {/* Card 3: Pending Review */}
          <div 
            className="bg-white rounded-xl shadow-xs border border-gray-150 p-6 text-center select-none hover:border-[#C9A84C] transition-colors cursor-pointer" 
            onClick={() => navigate('/college-manager/students')}>
            <span className="text-4xl font-black text-[#C9A84C] font-serif block mb-2">{stats.pendingPublish}</span>
            <span className="text-xs text-[#C9A84C] font-extrabold uppercase tracking-widest block">Pending Review</span>
            <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">Results awaiting your approval</p>
            <div className="mt-3">
              <span className="text-[9px] text-[#C9A84C] font-bold uppercase tracking-wide">Click to Review →</span>
            </div>
          </div>
          
        </div>
        
        {/* SECTION TWO — Application Status Breakdown */}
        <div className="bg-white rounded-xl shadow-xs border border-gray-150 p-6 select-none">
          <h3 className="text-sm font-black text-gray-800 uppercase tracking-wider mb-4">Application Status Breakdown</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Pending Applications */}
            <div className="flex items-center justify-between p-4 bg-amber-50/50 rounded-lg border border-amber-200/50">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Pending</span>
                <span className="text-[10px] text-gray-500 mt-0.5">Awaiting HR review</span>
              </div>
              <span className="text-2xl font-black text-amber-600 font-serif">{stats.pendingStudents}</span>
            </div>
            
            {/* Approved Applications */}
            <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-200/50">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Approved</span>
                <span className="text-[10px] text-gray-500 mt-0.5">Active internships</span>
              </div>
              <span className="text-2xl font-black text-green-600 font-serif">{stats.approvedStudents}</span>
            </div>
            
            {/* Rejected Applications */}
            <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg border border-red-200/50">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Rejected</span>
                <span className="text-[10px] text-gray-500 mt-0.5">Not approved</span>
              </div>
              <span className="text-2xl font-black text-red-600 font-serif">{stats.rejectedStudents}</span>
            </div>
            
          </div>
        </div>
        
        {/* SECTION THREE — Quick Actions */}
        <div className="bg-white rounded-xl shadow-xs border border-gray-150 p-6 select-none">
          <h3 className="text-sm font-black text-gray-800 uppercase tracking-wider mb-4">Quick Actions</h3>
          <div className="flex flex-col md:flex-row gap-3">
            
            {/* Button: View All Students */}
            <button
              onClick={() => navigate('/college-manager/students')}
              className="w-full bg-[#C9A84C] hover:bg-[#B7963A] text-white text-xs font-bold uppercase tracking-widest px-6 py-3 rounded-lg transition-colors border-0 cursor-pointer select-none"
            >
              View All Students
            </button>
            
          </div>
        </div>
        
        {/* SECTION FOUR — Information Banner */}
        {stats.pendingPublish > 0 && (
          <div className="bg-[#FFF8E7] border-l-4 border-[#C9A84C] p-4 rounded-lg">
            <div className="flex items-start gap-3">
              <span className="text-xl">📋</span>
              <div className="flex-1">
                <p className="text-sm font-bold text-gray-800 mb-1">Action Required</p>
                <p className="text-xs text-gray-600 leading-relaxed">
                  You have <strong>{stats.pendingPublish}</strong> result{stats.pendingPublish !== 1 ? 's' : ''} pending your review and approval. 
                  Once you publish these results, students will be able to view their final scores and download certificates.
                </p>
                <button
                  onClick={() => navigate('/college-manager/students')}
                  className="mt-3 text-xs font-bold text-[#C9A84C] hover:text-[#B7963A] uppercase tracking-wide transition-colors"
                >
                  Review Pending Results →
                </button>
              </div>
            </div>
          </div>
        )}
        
      </div>
    );
  }
  
  return (
    <DashboardLayout role={user ? user.role : 'college_manager'} pageTitle="College Manager Dashboard">
      <div className="flex flex-col select-none font-sans min-h-screen pb-12">
        
        {/* TOP INTRO SUMMARY TITLE BAR */}
        <div className="mb-8">
          <h2 className="text-2xl font-black text-gray-800 tracking-tight font-serif mb-1">College Manager Dashboard</h2>
          
          {/* Show college name badge */}
          {stats && stats.collegeName && (
            <div className="mb-4">
              <span className="bg-amber-50 text-[#9C823A] border border-[#C9A84C]/30 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider inline-block">
                {stats.collegeName}
              </span>
            </div>
          )}
          
          <p className="text-sm text-gray-500">
            Monitor your college's internship applications and review final results before publishing to students
          </p>
        </div>
        
        {dashboardContent}
        
      </div>
    </DashboardLayout>
  );
};

export default CollegeManagerDashboard;
