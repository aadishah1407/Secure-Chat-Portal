import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import QRCode from 'qrcode.react';

export default function Security() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState('2fa');
  const [qrCode, setQrCode] = useState('');
  const [backupCodes, setBackupCodes] = useState([]);
  const [twoFactorOtp, setTwoFactorOtp] = useState('');
  const [showing2FASetup, setShowing2FASetup] = useState(false);
  const [locations, setLocations] = useState([]);
  const [newLocation, setNewLocation] = useState({
    latitude: '',
    longitude: '',
    radius: '50',
  });

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (activeTab === 'locations') {
      fetchLocations();
    }
  }, [user, navigate, activeTab]);

  const fetchLocations = async () => {
    try {
      const response = await apiClient.get('/users/locations');
      setLocations(response.data);
    } catch (error) {
      console.error('Failed to fetch locations:', error);
    }
  };

  const handleSetup2FA = async () => {
    try {
      const response = await apiClient.post('/auth/setup-2fa');
      setQrCode(response.data.qrCode);
      setBackupCodes(response.data.backupCodes);
      setShowing2FASetup(true);
    } catch (error) {
      toast.error('Failed to setup 2FA');
    }
  };

  const handleEnable2FA = async () => {
    if (!twoFactorOtp.trim()) {
      toast.error('Please enter the OTP');
      return;
    }

    try {
      const response = await apiClient.post('/auth/enable-2fa', {
        secret: backupCodes, // Should be the secret returned from setup
        backupCodes,
        otp: twoFactorOtp,
      });

      toast.success('2FA enabled successfully!');
      setShowing2FASetup(false);
      setTwoFactorOtp('');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to enable 2FA');
    }
  };


  const handleAddLocation = async (e) => {
    e.preventDefault();

    if (!newLocation.latitude || !newLocation.longitude || !newLocation.radius) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      await apiClient.post('/users/locations', {
        latitude: parseFloat(newLocation.latitude),
        longitude: parseFloat(newLocation.longitude),
        radius: parseFloat(newLocation.radius),
      });

      toast.success('Location added successfully!');
      setNewLocation({ latitude: '', longitude: '', radius: '50' });
      fetchLocations();
    } catch (error) {
      toast.error('Failed to add location');
    }
  };

  const handleDeleteLocation = async (index) => {
    try {
      await apiClient.delete(`/users/locations/${index}`);
      toast.success('Location removed');
      fetchLocations();
    } catch (error) {
      toast.error('Failed to remove location');
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <button
            onClick={() => navigate('/dashboard')}
            className="text-blue-600 font-semibold hover:text-blue-700"
          >
            ← Back to Dashboard
          </button>
          <h1 className="text-2xl font-bold text-gray-800">Security Settings</h1>
          <div />
        </div>
      </nav>

      {/* Content */}
      <div className="max-w-4xl mx-auto p-8">
        {/* Tabs */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="flex border-b">
            <button
              onClick={() => setActiveTab('2fa')}
              className={`px-6 py-4 font-semibold ${
                activeTab === '2fa'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              🔐 Two-Factor Authentication
            </button>
            <button
              onClick={() => setActiveTab('locations')}
              className={`px-6 py-4 font-semibold ${
                activeTab === 'locations'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              📍 Trusted Locations
            </button>
          </div>

          <div className="p-8">
            {/* 2FA Tab */}
            {activeTab === '2fa' && (
              <div>
                <h2 className="text-2xl font-bold mb-4">Two-Factor Authentication</h2>
                <p className="text-gray-600 mb-6">
                  Add an extra layer of security to your account by enabling 2FA.
                </p>

                {user.twoFactorEnabled ? (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-green-700 font-semibold">✓ 2FA is enabled</p>
                    <p className="text-green-600 text-sm mt-2">
                      Your account is protected with two-factor authentication.
                    </p>
                  </div>
                ) : (
                  <div>
                    {!showing2FASetup ? (
                      <button
                        onClick={handleSetup2FA}
                        className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
                      >
                        Enable 2FA
                      </button>
                    ) : (
                      <div className="space-y-4">
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <h3 className="font-semibold mb-4">Scan with your authenticator app</h3>
                          {qrCode && (
                            <div className="flex justify-center mb-4">
                              <QRCode value={qrCode} size={256} />
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium mb-2">Enter OTP from your app</label>
                          <input
                            type="text"
                            value={twoFactorOtp}
                            onChange={(e) => setTwoFactorOtp(e.target.value)}
                            maxLength="6"
                            placeholder="000000"
                            className="w-full px-4 py-2 text-2xl text-center tracking-widest border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div className="bg-yellow-50 p-4 rounded-lg">
                          <p className="font-semibold mb-2 text-yellow-800">Save your backup codes</p>
                          <div className="space-y-1 font-mono text-sm">
                            {backupCodes.map((code, index) => (
                              <div key={index}>{code}</div>
                            ))}
                          </div>
                          <p className="text-xs text-yellow-700 mt-2">
                            Store these codes in a safe place. You can use them to regain access if you lose your device.
                          </p>
                        </div>

                        <button
                          onClick={handleEnable2FA}
                          className="w-full bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                        >
                          Enable 2FA
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Locations Tab */}
            {activeTab === 'locations' && (
              <div>
                <h2 className="text-2xl font-bold mb-6">Trusted Locations</h2>
                <p className="text-gray-600 mb-4">
                  Add locations where you typically access the portal. Access from other locations may require additional verification.
                </p>

                {/* Add Location Form */}
                <div className="bg-gray-50 p-6 rounded-lg mb-6">
                  <h3 className="font-semibold mb-4">Add New Location</h3>
                  <form onSubmit={handleAddLocation} className="space-y-4 max-w-md">
                    <div>
                      <label className="block text-sm font-medium mb-2">Latitude</label>
                      <input
                        type="number"
                        step="0.00001"
                        value={newLocation.latitude}
                        onChange={(e) => setNewLocation({ ...newLocation, latitude: e.target.value })}
                        placeholder="28.5355"
                        className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Longitude</label>
                      <input
                        type="number"
                        step="0.00001"
                        value={newLocation.longitude}
                        onChange={(e) => setNewLocation({ ...newLocation, longitude: e.target.value })}
                        placeholder="77.0983"
                        className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Radius (meters)</label>
                      <input
                        type="number"
                        value={newLocation.radius}
                        onChange={(e) => setNewLocation({ ...newLocation, radius: e.target.value })}
                        className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <button
                      type="submit"
                      className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
                    >
                      Add Location
                    </button>
                  </form>
                </div>

                {/* Locations List */}
                {locations.length > 0 ? (
                  <div className="space-y-2">
                    {locations.map((location, index) => (
                      <div key={index} className="flex justify-between items-center bg-gray-50 p-4 rounded">
                        <div>
                          <p className="font-semibold">Lat: {location.latitude}, Lon: {location.longitude}</p>
                          <p className="text-sm text-gray-600">Radius: {location.radius}m</p>
                        </div>
                        <button
                          onClick={() => handleDeleteLocation(index)}
                          className="text-red-600 hover:text-red-700 font-semibold"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500">No trusted locations added yet</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
