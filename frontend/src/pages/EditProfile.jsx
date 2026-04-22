import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';

export default function EditProfile() {
  const navigate = useNavigate();
  const { user, initialize, updateUser } = useAuthStore();
  const fileInputRef = useRef(null);

  const [profileData, setProfileData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    phoneNumber: user?.phoneNumber || '',
    studentId: user?.studentId || '',
    department: user?.department || '',
    semester: user?.semester || '',
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [profileImage, setProfileImage] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB');
        return;
      }

      setProfileImage(file);

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      console.log('Starting profile update with data:', profileData);

      // Create a simple JSON object instead of FormData
      const updateData = {
        firstName: profileData.firstName,
        lastName: profileData.lastName,
        phoneNumber: profileData.phoneNumber,
        studentId: profileData.studentId,
        department: profileData.department,
        semester: profileData.semester,
      };

      console.log('Sending update data:', updateData);

      // Send as JSON, not FormData
      const res = await apiClient.put('/users/profile', updateData);

      console.log('Update response:', res.data);

      if (res.data) {
        toast.success('Profile updated successfully!');
        console.log('✓ Update successful, response:', res.data);
        
        // Update the user data immediately in store
        if (res.data.user) {
          console.log('✓ Updating Zustand store with:', res.data.user);
          updateUser(res.data.user);
          
          // Also update the local profileData state with the new values
          console.log('✓ Updating local profileData state...');
          const newProfileData = {
            firstName: res.data.user.firstName || '',
            lastName: res.data.user.lastName || '',
            phoneNumber: res.data.user.phoneNumber || '',
            studentId: res.data.user.studentId || '',
            department: res.data.user.department || '',
            semester: res.data.user.semester || '',
          };
          setProfileData(newProfileData);
          console.log('✓ Local state updated:', newProfileData);
        }
        
        // Also refresh from server to ensure sync
        console.log('✓ Calling initialize() to refresh auth store...');
        await initialize();
        console.log('✓ Auth store reinitialized');
        
        // Instead of redirect, reload the page to force a fresh load from database
        setTimeout(() => {
          console.log('✓ Reloading page to refresh data...');
          window.location.reload();
        }, 500);
      }
    } catch (error) {
      console.error('✗ Profile update error:', error);
      console.error('✗ Error response:', error.response?.data);
      toast.error(error.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfilePicture = async (e) => {
    e.preventDefault();
    if (!profileImage) {
      toast.error('Please select an image first');
      return;
    }
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('profileImage', profileImage);

      const res = await apiClient.put('/users/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data) {
        toast.success('Profile picture saved successfully!');
        // Update the user data immediately in store
        if (res.data.user) {
          updateUser(res.data.user);
        }
        // Also refresh from server to ensure sync
        await initialize();
        setProfileImage(null);
        setProfileImagePreview(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save profile picture');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    if (passwordData.newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    setLoading(true);

    try {
      const res = await apiClient.post('/auth/change-password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });

      if (res.data) {
        toast.success('Password changed successfully!');
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Edit Profile</h1>
          <p className="text-gray-600">Update your personal information</p>
        </div>

        <div className="space-y-6">
          {/* Profile Picture Section */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Profile Picture</h2>

            <div className="flex items-center gap-6">
              {/* Avatar Preview */}
              <div className="flex-shrink-0">
                <div
                  className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-3xl font-bold"
                  style={{
                    backgroundImage: profileImagePreview || user?.profileImage
                      ? `url(${profileImagePreview || user?.profileImage})`
                      : 'linear-gradient(135deg, #3b82f6 0%, #1e40af 100%)',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  {!profileImagePreview && !user?.profileImage &&
                    `${user?.firstName?.[0]}${user?.lastName?.[0]}`}
                </div>
              </div>

              {/* Upload Button */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                />
                {user?.profileImage && !profileImagePreview && (
                  <p className="text-sm text-green-600 mb-2 font-semibold">
                    ✓ Current picture uploaded
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold transition"
                >
                  📷 {profileImagePreview ? 'Change Image' : 'Choose Image'}
                </button>
                <p className="text-xs text-gray-500 mt-2">
                  Max 5MB, JPG/PNG/GIF
                </p>
                {profileImage && (
                  <p className="text-sm text-blue-600 mt-2 font-semibold">
                    📝 New image: {profileImage.name}
                  </p>
                )}
                {profileImage && (
                  <button
                    type="button"
                    onClick={handleSaveProfilePicture}
                    disabled={loading}
                    className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-6 py-2 rounded-lg font-semibold transition mt-3 w-full"
                  >
                    {loading ? 'Saving...' : '💾 Save Profile Picture'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Profile Information Form */}
          <form onSubmit={handleProfileUpdate} className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Personal Information</h2>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    value={profileData.firstName}
                    onChange={handleProfileChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    value={profileData.lastName}
                    onChange={handleProfileChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email (Cannot be changed)
                </label>
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enrollment ID (5-12 characters)
                </label>
                <input
                  type="text"
                  name="studentId"
                  value={profileData.studentId}
                  onChange={handleProfileChange}
                  minLength="5"
                  maxLength="12"
                  placeholder="e.g., 1234567890"
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition ${
                    profileData.studentId.length >= 5 && profileData.studentId.length <= 12 ? 'border-green-500 focus:ring-green-500' :
                    profileData.studentId.length > 0 && (profileData.studentId.length < 5 || profileData.studentId.length > 12) ? 'border-red-500 focus:ring-red-500' :
                    'border-gray-300 focus:ring-blue-500'
                  }`}
                />
                {profileData.studentId && (profileData.studentId.length < 5 || profileData.studentId.length > 12) && (
                  <p className="text-red-600 text-sm mt-1">❌ Enrollment ID must be 5-12 characters (currently {profileData.studentId.length})</p>
                )}
                {profileData.studentId.length >= 5 && profileData.studentId.length <= 12 && (
                  <p className="text-green-600 text-sm mt-1">✅ Valid Enrollment ID</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phoneNumber"
                  value={profileData.phoneNumber}
                  onChange={handleProfileChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Department
                  </label>
                  <select
                    name="department"
                    value={profileData.department}
                    onChange={handleProfileChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Department</option>
                    <option value="Computer Science">Computer Science</option>
                    <option value="Information Technology">Information Technology</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Mechanical">Mechanical</option>
                    <option value="Civil">Civil</option>
                    <option value="Electrical">Electrical</option>
                    <option value="Chemical">Chemical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Semester
                  </label>
                  <select
                    name="semester"
                    value={profileData.semester}
                    onChange={handleProfileChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Semester</option>
                    <option value="1">Semester 1</option>
                    <option value="2">Semester 2</option>
                    <option value="3">Semester 3</option>
                    <option value="4">Semester 4</option>
                    <option value="5">Semester 5</option>
                    <option value="6">Semester 6</option>
                    <option value="7">Semester 7</option>
                    <option value="8">Semester 8</option>
                  </select>
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-bold py-2 px-4 rounded-lg transition"
                >
                  {loading ? 'Updating...' : 'Update Profile'}
                </button>
              </div>
            </div>
          </form>

          {/* Change Password Form */}
          <form onSubmit={handlePasswordUpdate} className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Change Password</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  name="currentPassword"
                  value={passwordData.currentPassword}
                  onChange={handlePasswordChange}
                  placeholder="Enter your current password"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  name="newPassword"
                  value={passwordData.newPassword}
                  onChange={handlePasswordChange}
                  placeholder="Enter new password (min 8 characters)"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  value={passwordData.confirmPassword}
                  onChange={handlePasswordChange}
                  placeholder="Confirm new password"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-bold py-2 px-4 rounded-lg transition"
                >
                  {loading ? 'Updating...' : 'Change Password'}
                </button>
              </div>
            </div>
          </form>

          {/* Back Button */}
          <button
            onClick={() => navigate('/dashboard')}
            className="w-full bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg transition"
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
