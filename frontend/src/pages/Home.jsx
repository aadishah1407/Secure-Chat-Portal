import React from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';

export default function Home() {
  const { isAuthenticated, user } = useAuthStore();

  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <nav className="bg-white shadow-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            <h1 className="text-2xl font-bold text-blue-600">🏫 Secure Campus Portal</h1>
            <Link to="/dashboard" className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg">
              Go to Dashboard
            </Link>
          </div>
        </nav>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-800 mb-4">Welcome, {user?.firstName}! 👋</h2>
            <p className="text-xl text-gray-600">You are logged in successfully</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <Link to="/dashboard" className="bg-white p-8 rounded-lg shadow-lg hover:shadow-xl transition transform hover:scale-105">
              <div className="text-4xl mb-4">📊</div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Dashboard</h3>
              <p className="text-gray-600">View your profile and login history</p>
            </Link>
            
            <Link to="/security" className="bg-white p-8 rounded-lg shadow-lg hover:shadow-xl transition transform hover:scale-105">
              <div className="text-4xl mb-4">🔐</div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Security</h3>
              <p className="text-gray-600">Manage 2FA, password, and locations</p>
            </Link>
            
            <div className="bg-white p-8 rounded-lg shadow-lg">
              <div className="text-4xl mb-4">💬</div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Chat</h3>
              <p className="text-gray-600">Coming soon - Encrypted messaging</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800">
      <nav className="bg-white bg-opacity-10 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <h1 className="text-2xl font-bold text-white">🏫 Secure Campus Portal</h1>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center text-white mb-16">
          <h1 className="text-5xl font-bold mb-6">Secure Student Campus Portal</h1>
          <p className="text-2xl text-blue-100 mb-8">Enterprise-Grade Security for Campus Communication</p>
          <div className="flex justify-center gap-4">
            <Link to="/login" className="bg-white text-blue-600 hover:bg-blue-50 px-8 py-3 rounded-lg font-bold transition">
              Login
            </Link>
            <Link to="/register" className="bg-blue-500 hover:bg-blue-400 text-white px-8 py-3 rounded-lg font-bold transition">
              Register
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-16">
          <div className="bg-white bg-opacity-10 backdrop-blur-md p-8 rounded-lg text-white text-center">
            <div className="text-4xl mb-4">🔒</div>
            <h3 className="text-xl font-bold mb-2">End-to-End Encryption</h3>
            <p className="text-blue-100">AES-256-CBC encryption for all messages</p>
          </div>

          <div className="bg-white bg-opacity-10 backdrop-blur-md p-8 rounded-lg text-white text-center">
            <div className="text-4xl mb-4">🔐</div>
            <h3 className="text-xl font-bold mb-2">Two-Factor Auth</h3>
            <p className="text-blue-100">TOTP-based authentication with backup codes</p>
          </div>

          <div className="bg-white bg-opacity-10 backdrop-blur-md p-8 rounded-lg text-white text-center">
            <div className="text-4xl mb-4">📍</div>
            <h3 className="text-xl font-bold mb-2">Location Tracking</h3>
            <p className="text-blue-100">IP logging and geolocation monitoring</p>
          </div>

          <div className="bg-white bg-opacity-10 backdrop-blur-md p-8 rounded-lg text-white text-center">
            <div className="text-4xl mb-4">📊</div>
            <h3 className="text-xl font-bold mb-2">Audit Logging</h3>
            <p className="text-blue-100">Complete activity tracking and monitoring</p>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8 mt-16">
          <div className="bg-white rounded-lg p-8 shadow-lg">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">✨ Features</h3>
            <ul className="text-gray-700 space-y-2">
              <li>✅ Secure Registration & Login</li>
              <li>✅ Email Verification (@nuv.ac.in)</li>
              <li>✅ Two-Factor Authentication</li>
              <li>✅ Encrypted Chat</li>
              <li>✅ Admin Dashboard</li>
              <li>✅ Session Management</li>
            </ul>
          </div>

          <div className="bg-white rounded-lg p-8 shadow-lg">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">🛡️ Security</h3>
            <ul className="text-gray-700 space-y-2">
              <li>✅ OWASP Top 10 Compliant</li>
              <li>✅ Bcrypt Password Hashing</li>
              <li>✅ JWT Authentication</li>
              <li>✅ CORS Protection</li>
              <li>✅ Rate Limiting</li>
              <li>✅ Input Validation</li>
            </ul>
          </div>

          <div className="bg-white rounded-lg p-8 shadow-lg">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">🚀 Tech Stack</h3>
            <ul className="text-gray-700 space-y-2">
              <li>✅ React 18</li>
              <li>✅ Node.js & Express</li>
              <li>✅ MongoDB</li>
              <li>✅ Tailwind CSS</li>
              <li>✅ Zustand State</li>
              <li>✅ Axios HTTP Client</li>
            </ul>
          </div>
        </div>

        <div className="bg-white bg-opacity-10 backdrop-blur-md rounded-lg p-12 mt-16 text-white text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Get Started?</h2>
          <p className="text-blue-100 mb-8 text-lg">Create a new account with your @nuv.ac.in email</p>
          <Link to="/register" className="bg-white text-blue-600 hover:bg-blue-50 px-8 py-3 rounded-lg font-bold transition inline-block">
            Register Now
          </Link>
        </div>
      </div>

      <footer className="bg-black bg-opacity-20 mt-20 py-8 text-center text-blue-100">
        <p>© 2026 Secure Campus Portal. Educational Use Only.</p>
      </footer>
    </div>
  );
}
