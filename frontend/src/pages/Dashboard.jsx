import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import { requestLocationAccess, isWithinCampus, CAMPUS_LOCATION } from '../utils/locationUtils';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout, locationVerified, setLocationVerified } = useAuthStore();
  const [loginHistory, setLoginHistory] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locationLoading, setLocationLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    // If already verified this session, skip location check
    if (locationVerified) {
      setLocationLoading(false);
      fetchUserData();
      return;
    }

    // First time: request location verification
    verifyLocation();
  }, [user, navigate, locationVerified]);

  const verifyLocation = async () => {
    try {
      setLocationLoading(true);
      console.log('🔍 Starting location verification...');
      
      const position = await requestLocationAccess();
      console.log('📍 Got position:', position);
      
      const isInCampus = isWithinCampus(position.latitude, position.longitude);
      console.log(`📌 Location check: ${isInCampus ? 'INSIDE' : 'OUTSIDE'} campus`);
      
      if (!isInCampus) {
        toast.error(
          `❌ Access Denied!\n\nYou are outside campus.\n\n` +
          `Your location: ${position.latitude.toFixed(6)}, ${position.longitude.toFixed(6)}\n` +
          `Campus location: ${CAMPUS_LOCATION.latitude}, ${CAMPUS_LOCATION.longitude}\n` +
          `Allowed radius: ${CAMPUS_LOCATION.radiusMeters} meters`,
          { duration: 5000 }
        );
        await logout();
        navigate('/login');
        return;
      }
      
      // Mark location as verified in authStore (persists across page navigation)
      setLocationVerified(true);
      toast.success('✅ Location verified - Access granted!', { duration: 2000 });
      console.log('✓ Location verification successful!');
      fetchUserData();
    } catch (error) {
      console.error('❌ Location verification error:', error);
      
      const errorMsg = error.message || 'Location access denied';
      
      // Show detailed error to user
      if (errorMsg.includes('permission')) {
        toast.error(
          `🚫 Location Permission Denied\n\n` +
          `Please enable location access:\n\n` +
          `Chrome/Edge: Settings → Privacy → Site settings → Location\n` +
          `Firefox: Preferences → Privacy → Permissions → Location\n` +
          `Safari: Preferences → Privacy → Websites → Location\n\n` +
          `Then refresh the page.`,
          { duration: 6000 }
        );
      } else if (errorMsg.includes('not supported')) {
        toast.error(
          `⚠️ Geolocation Not Supported\n\n` +
          `Your browser doesn't support location services.\n` +
          `Please use: Chrome, Firefox, Safari, or Edge`,
          { duration: 5000 }
        );
      } else if (errorMsg.includes('timeout')) {
        toast.error(
          `⏱️ Location Request Timed Out\n\n` +
          `Please try again.\n` +
          `Make sure location services are enabled on your device.`,
          { duration: 5000 }
        );
      } else if (errorMsg.includes('User denied')) {
        toast.error(
          `🚫 You Declined Location Access\n\n` +
          `Please click "Allow" when prompted\n` +
          `or enable it in browser settings and refresh.`,
          { duration: 5000 }
        );
      } else {
        toast.error(
          `❌ Location Error\n\n${errorMsg}`,
          { duration: 5000 }
        );
      }
      
      // Don't logout immediately, let user retry
      console.log('Location verification failed, user can retry');
    } finally {
      setLocationLoading(false);
    }
  };

  const fetchUserData = async () => {
    try {
      const [historyRes, sessionsRes] = await Promise.all([
        apiClient.get('/users/login-history'),
        apiClient.get('/users/sessions'),
      ]);

      setLoginHistory(historyRes.data);
      setActiveSessions(sessionsRes.data);
    } catch (error) {
      console.error('Failed to fetch user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const handleTerminateSession = async (sessionId) => {
    try {
      await apiClient.delete(`/users/sessions/${sessionId}`);
      toast.success('Session terminated');
      fetchUserData();
    } catch (error) {
      toast.error('Failed to terminate session');
    }
  };

  if (!user) return null;

  if (!locationVerified) {
    if (locationLoading) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
          <div className="text-center text-white max-w-md">
            <div className="mb-6 text-6xl animate-spin">📍</div>
            <h2 className="text-3xl font-bold mb-3">Verifying Location...</h2>
            <p className="text-xl text-blue-100 mb-2">Please enable location access</p>
            <p className="text-lg text-blue-200 mb-6">and stay within campus area</p>
            
            <div className="bg-blue-700 bg-opacity-50 rounded-lg p-4 mb-6 text-sm text-blue-100">
              <p className="font-semibold mb-2">💡 If location permission doesn't appear:</p>
              <ul className="text-left space-y-1 text-xs">
                <li>✓ Check your browser's permission prompt (top-left or top-right)</li>
                <li>✓ Click "Allow" when asked for location access</li>
                <li>✓ Make sure location services are enabled on your device</li>
                <li>✓ Ensure you're connected to WiFi or have mobile data enabled</li>
              </ul>
            </div>

            <button
              onClick={() => {
                setLocationLoading(true);
                setLocationVerified(false);
                setTimeout(() => verifyLocation(), 500);
              }}
              className="bg-blue-400 hover:bg-blue-300 text-blue-900 px-6 py-2 rounded-lg font-bold transition transform hover:scale-105"
            >
              🔄 Retry Location Access
            </button>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Navigation Bar */}
      <nav className="bg-gradient-to-r from-blue-600 via-blue-700 to-blue-800 shadow-2xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🏫</span>
            <h1 className="text-3xl font-bold text-white">Secure Campus Portal</h1>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-white font-semibold text-lg">{user.firstName} {user.lastName}</p>
              <p className="text-blue-100 text-sm">📍 On Campus</p>
            </div>
            <button
              onClick={handleLogout}
              className="bg-red-500 hover:bg-red-600 text-white px-6 py-2 rounded-lg font-bold transition transform hover:scale-105 shadow-lg"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-8">
        {/* Welcome Section */}
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-2xl shadow-2xl p-8 mb-8 text-white border-l-4 border-blue-400">
          <h2 className="text-4xl font-bold mb-3">
            Welcome, {user.firstName}! 👋
          </h2>
          <p className="text-lg text-blue-100">
            Student ID: <span className="font-semibold">{user.studentId}</span> | Department: <span className="font-semibold">{user.department}</span> | Semester: <span className="font-semibold">{user.semester}</span>
          </p>
        </div>

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* User Profile Section */}
          <div className="bg-white rounded-2xl shadow-xl p-8 transform hover:scale-105 transition border-t-4 border-blue-500">
            <div className="flex items-center gap-3 mb-6">
              <span className="text-4xl">👤</span>
              <h3 className="text-2xl font-bold text-gray-800">Your Profile</h3>
            </div>

            {/* Profile Picture */}
            {user.profileImage && (
              <div className="mb-6 text-center">
                <img
                  src={user.profileImage}
                  alt="Profile"
                  className="w-32 h-32 rounded-full object-cover mx-auto border-4 border-blue-500 shadow-lg"
                />
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-gray-200">
                <span className="text-2xl">✉️</span>
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="font-semibold text-gray-800">{user.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 pb-3 border-b border-gray-200">
                <span className="text-2xl">📱</span>
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <p className="font-semibold text-gray-800">{user.phoneNumber}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 pb-3 border-b border-gray-200">
                <span className="text-2xl">🏢</span>
                <div>
                  <p className="text-sm text-gray-600">Department</p>
                  <p className="font-semibold text-gray-800">{user.department}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 pb-3 border-b border-gray-200">
                <span className="text-2xl">🆔</span>
                <div>
                  <p className="text-sm text-gray-600">Enrollment ID</p>
                  <p className="font-semibold text-gray-800">{user.studentId}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-2xl">🔐</span>
                <div>
                  <p className="text-sm text-gray-600">2FA Status</p>
                  <p className={`font-semibold ${user.twoFactorEnabled ? 'text-green-600' : 'text-orange-600'}`}>
                    {user.twoFactorEnabled ? '✓ Enabled' : '✗ Disabled'}
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={() => navigate('/edit-profile')}
              className="w-full mt-6 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white px-6 py-3 rounded-lg font-bold transition shadow-lg"
            >
              ✏️ Edit Profile
            </button>
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-2xl shadow-xl p-8 transform hover:scale-105 transition border-t-4 border-green-500">
            <div className="flex items-center gap-3 mb-6">
              <span className="text-4xl">⚡</span>
              <h3 className="text-2xl font-bold text-gray-800">Quick Actions</h3>
            </div>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/chat')}
                className="w-full text-left px-6 py-4 bg-gradient-to-r from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 rounded-lg text-blue-700 font-bold flex items-center gap-3 transition shadow-md"
              >
                <span className="text-2xl">�</span>
                Go to Chat
              </button>
              <button
                onClick={() => navigate('/security')}
                className="w-full text-left px-6 py-4 bg-gradient-to-r from-green-50 to-green-100 hover:from-green-100 hover:to-green-200 rounded-lg text-green-700 font-bold flex items-center gap-3 transition shadow-md"
              >
                <span className="text-2xl">🔒</span>
                Security Settings
              </button>
              {user.role === 'admin' && (
                <button
                  onClick={() => navigate('/admin')}
                  className="w-full text-left px-6 py-4 bg-gradient-to-r from-purple-50 to-purple-100 hover:from-purple-100 hover:to-purple-200 rounded-lg text-purple-700 font-bold flex items-center gap-3 transition shadow-md"
                >
                  <span className="text-2xl">👨‍💼</span>
                  Admin Panel
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Login History */}
        <div className="bg-white rounded-2xl shadow-xl p-8 mt-8 border-t-4 border-purple-500">
          <div className="flex items-center gap-3 mb-6">
            <span className="text-4xl">📊</span>
            <h3 className="text-2xl font-bold text-gray-800">Recent Login Activity</h3>
          </div>
          {loading ? (
            <div className="flex justify-center items-center py-8">
              <div className="text-center">
                <div className="inline-block animate-spin text-4xl mb-2">⏳</div>
                <p className="text-gray-500 font-semibold">Loading activity...</p>
              </div>
            </div>
          ) : loginHistory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-100 to-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">Date & Time</th>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">IP Address</th>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">Location</th>
                    <th className="px-6 py-4 text-left font-bold text-gray-700">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loginHistory.slice(0, 5).map((login, index) => (
                    <tr key={index} className="border-b border-gray-200 hover:bg-gray-50 transition">
                      <td className="px-6 py-4 text-gray-700 font-medium">{new Date(login.timestamp).toLocaleString()}</td>
                      <td className="px-6 py-4 text-gray-700 font-mono">{login.ipAddress}</td>
                      <td className="px-6 py-4 text-gray-700">
                        {login.locationData?.city === 'Unknown' || !login.locationData?.city
                          ? 'Navrachana University, India'
                          : `${login.locationData?.city}, ${login.locationData?.country}`}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${login.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {login.success ? '✓ Success' : '✗ Failed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-4xl mb-3">📭</p>
              <p className="text-gray-500 font-semibold">No login history available</p>
            </div>
          )}
        </div>

        {/* Active Sessions */}
        {activeSessions.length > 0 && (
          <div className="bg-white rounded-2xl shadow-xl p-8 mt-8 border-t-4 border-orange-500">
            <div className="flex items-center gap-3 mb-6">
              <span className="text-4xl">🖥️</span>
              <h3 className="text-2xl font-bold text-gray-800">Active Sessions</h3>
            </div>
            <div className="space-y-3">
              {activeSessions.map((session) => (
                <div key={session.sessionId} className="flex justify-between items-center border-b pb-4 border-gray-200 hover:bg-gray-50 p-4 rounded-lg transition">
                  <div>
                    <p className="font-bold text-gray-800 text-lg">{session.ipAddress}</p>
                    <p className="text-sm text-gray-500">
                      🕐 Logged in {new Date(session.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    onClick={() => handleTerminateSession(session.sessionId)}
                    className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg font-bold transition transform hover:scale-105 shadow-md"
                  >
                    Terminate
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
