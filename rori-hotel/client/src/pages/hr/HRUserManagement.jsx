// This page allows HR to view, ban/unban, and delete all users (students and supervisors).
import React, { useState, useEffect } from 'react'; // Import React hooks for state and lifecycle management.
import DashboardLayout from '../../components/DashboardLayout'; // Import layout wrapper component.
import api from '../../utils/api'; // Import configured Axios instance for API calls.
import { Trash2, Ban, Check, AlertTriangle } from 'lucide-react'; // Import icons from lucide-react.

// Create HRUserManagement functional component.
const HRUserManagement = () => {
  // State for storing all users list.
  const [users, setUsers] = useState([]); // Initialize users as empty array.
  // State for loading indicator.
  const [loading, setLoading] = useState(true); // Start with loading true.
  // State for error messages.
  const [error, setError] = useState(''); // Initialize error as empty string.
  // State for success messages.
  const [success, setSuccess] = useState(''); // Initialize success as empty string.
  // State for selected user to ban/delete.
  const [selectedUser, setSelectedUser] = useState(null); // Initialize as null.
  // State for ban reason input.
  const [banReason, setBanReason] = useState(''); // Initialize as empty string.
  // State for showing ban modal.
  const [showBanModal, setShowBanModal] = useState(false); // Initialize as false.
  // State for showing delete confirmation modal.
  const [showDeleteModal, setShowDeleteModal] = useState(false); // Initialize as false.
  // State for action in progress.
  const [actionInProgress, setActionInProgress] = useState(false); // Initialize as false.

  // Fetch all users on component mount.
  useEffect(() => {
    fetchAllUsers(); // Call fetch function.
  }, []); // Run once on mount.

  // Function to fetch all users from API.
  const fetchAllUsers = async () => {
    try {
      setLoading(true); // Set loading true.
      setError(''); // Clear errors.
      const response = await api.get('/users-all'); // GET request to fetch all users.
      setUsers(response.data.users); // Store users in state.
    } catch (err) {
      console.error('Error fetching users:', err); // Log error.
      setError('Failed to load users. Please try again.'); // Set error message.
    } finally {
      setLoading(false); // Set loading false.
    }
  };

  // Function to ban a user.
  const handleBan = async () => {
    if (!selectedUser || !banReason.trim()) {
      setError('Please provide a reason for banning this user.');
      return;
    }

    try {
      setActionInProgress(true);
      setError('');
      setSuccess('');
      
      await api.post(`/users-ban/${selectedUser._id}`, { reason: banReason });
      
      setSuccess(`User ${selectedUser.fullName} has been banned successfully.`);
      setShowBanModal(false);
      setBanReason('');
      setSelectedUser(null);
      fetchAllUsers(); // Refresh users list.
    } catch (err) {
      console.error('Error banning user:', err);
      setError(err.response?.data?.message || 'Failed to ban user.');
    } finally {
      setActionInProgress(false);
    }
  };

  // Function to unban a user.
  const handleUnban = async (user) => {
    try {
      setActionInProgress(true);
      setError('');
      setSuccess('');
      
      await api.post(`/users-unban/${user._id}`);
      
      setSuccess(`User ${user.fullName} has been unbanned successfully.`);
      fetchAllUsers(); // Refresh users list.
    } catch (err) {
      console.error('Error unbanning user:', err);
      setError(err.response?.data?.message || 'Failed to unban user.');
    } finally {
      setActionInProgress(false);
    }
  };

  // Function to delete a user.
  const handleDelete = async () => {
    if (!selectedUser) return;

    try {
      setActionInProgress(true);
      setError('');
      setSuccess('');
      
      await api.delete(`/users-delete/${selectedUser._id}`);
      
      setSuccess(`User ${selectedUser.fullName} has been deleted successfully.`);
      setShowDeleteModal(false);
      setSelectedUser(null);
      fetchAllUsers(); // Refresh users list.
    } catch (err) {
      console.error('Error deleting user:', err);
      setError(err.response?.data?.message || 'Failed to delete user.');
    } finally {
      setActionInProgress(false);
    }
  };

  // Function to open ban modal.
  const openBanModal = (user) => {
    setSelectedUser(user);
    setBanReason('');
    setShowBanModal(true);
  };

  // Function to open delete modal.
  const openDeleteModal = (user) => {
    setSelectedUser(user);
    setShowDeleteModal(true);
  };

  return (
    <DashboardLayout role="hr" pageTitle="User Management">
      <div className="flex flex-col gap-6 font-sans select-none pb-12">
        
        {/* Alert messages */}
        {error && (
          <div className="bg-red-50 text-red-600 text-sm p-4 rounded-xl border border-red-100 font-medium">
            {error}
          </div>
        )}
        
        {success && (
          <div className="bg-green-50 text-green-600 text-sm p-4 rounded-xl border border-green-100 font-medium">
            {success}
          </div>
        )}

        {/* Page header */}
        <div className="bg-white p-5 rounded-xl border border-gray-150 shadow-xs">
          <h2 className="text-xl font-serif font-bold text-gray-900 mb-2">User Management</h2>
          <p className="text-sm text-gray-500">
            Manage all student and supervisor accounts. You can ban, unban, or permanently delete users.
          </p>
        </div>

        {/* Users list */}
        {loading ? (
          <div className="text-center py-12 text-gray-400">
            <p>Loading users...</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-150 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-150">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((user) => (
                    <tr key={user._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">{user.fullName}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{user.email}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className="inline-flex px-2 py-1 text-xs font-bold rounded-full bg-blue-50 text-blue-600">
                          {user.role.replace('supervisor_', '').toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {user.isBanned ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold rounded-full bg-red-50 text-red-600">
                            <Ban size={12} />
                            BANNED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold rounded-full bg-green-50 text-green-600">
                            <Check size={12} />
                            ACTIVE
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex items-center gap-2">
                          {user.isBanned ? (
                            <button
                              onClick={() => handleUnban(user)}
                              disabled={actionInProgress}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-green-600 bg-green-50 hover:bg-green-100 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <Check size={14} />
                              Unban
                            </button>
                          ) : (
                            <button
                              onClick={() => openBanModal(user)}
                              disabled={actionInProgress}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <Ban size={14} />
                              Ban
                            </button>
                          )}
                          <button
                            onClick={() => openDeleteModal(user)}
                            disabled={actionInProgress}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-50"
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {users.length === 0 && !loading && (
              <div className="text-center py-12 text-gray-400">
                <p>No users found.</p>
              </div>
            )}
          </div>
        )}

        {/* Ban modal */}
        {showBanModal && selectedUser && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                  <Ban className="text-orange-600" size={20} />
                </div>
                <h3 className="text-lg font-bold text-gray-900">Ban User</h3>
              </div>
              
              <p className="text-sm text-gray-600 mb-4">
                You are about to ban <strong>{selectedUser.fullName}</strong> ({selectedUser.email}).
                This will prevent them from logging in.
              </p>
              
              <div className="mb-4">
                <label className="block text-xs font-bold text-gray-700 uppercase mb-2">
                  Ban Reason *
                </label>
                <textarea
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="Enter reason for banning this user..."
                />
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowBanModal(false);
                    setSelectedUser(null);
                    setBanReason('');
                  }}
                  disabled={actionInProgress}
                  className="flex-1 px-4 py-2 text-sm font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBan}
                  disabled={actionInProgress || !banReason.trim()}
                  className="flex-1 px-4 py-2 text-sm font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  {actionInProgress ? 'Banning...' : 'Ban User'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete modal */}
        {showDeleteModal && selectedUser && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertTriangle className="text-red-600" size={20} />
                </div>
                <h3 className="text-lg font-bold text-gray-900">Delete User</h3>
              </div>
              
              <p className="text-sm text-gray-600 mb-4">
                Are you sure you want to permanently delete <strong>{selectedUser.fullName}</strong> ({selectedUser.email})?
              </p>
              
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                <p className="text-xs font-bold text-red-600">
                  ⚠️ WARNING: This action cannot be undone. All user data will be permanently deleted.
                </p>
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setSelectedUser(null);
                  }}
                  disabled={actionInProgress}
                  className="flex-1 px-4 py-2 text-sm font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={actionInProgress}
                  className="flex-1 px-4 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  {actionInProgress ? 'Deleting...' : 'Delete User'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </DashboardLayout>
  );
};

export default HRUserManagement;
