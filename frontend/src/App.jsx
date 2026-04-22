import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Chat from './pages/Chat';
import EditProfile from './pages/EditProfile';
import Security from './pages/Security';
import Admin from './pages/Admin';
import { Toaster } from 'react-hot-toast';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? children : <Navigate to="/login" />;
}

function AdminRoute({ children }) {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" />;
  return user?.role === 'admin' ? children : <Navigate to="/dashboard" />;
}

// Minimal Home Page
function Home() {
  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #2563eb 0%, #1e40af 100%)', color: 'white', display: 'flex', flexDirection: 'column' }}>
      <header style={{ width: '100%', background: 'rgba(255,255,255,0.08)', borderBottom: '1px solid rgba(255,255,255,0.15)' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold' }}>🏫 Secure Campus Portal</h1>
          <nav style={{ display: 'flex', gap: 16, fontSize: 14, opacity: 0.9 }}>
            <a href="#features" style={{ color: 'white', textDecoration: 'none' }}>Features</a>
            <a href="#contact" style={{ color: 'white', textDecoration: 'none' }}>Contact</a>
          </nav>
        </div>
      </header>

      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
        <div style={{ maxWidth: 900, margin: '0 auto', textAlign: 'center' }}>
          <h2 style={{ fontSize: '44px', fontWeight: 800, marginBottom: 12 }}>Secure Student Campus Portal</h2>
          <p style={{ fontSize: 18, marginBottom: 28, opacity: 0.9 }}>Enterprise-Grade Security for Campus Communication</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16 }}>
            <a href="/login" style={{ background: 'white', color: '#2563eb', padding: '12px 32px', borderRadius: 10, fontWeight: 700, textDecoration: 'none' }}>Login</a>
            <a href="/register" style={{ background: '#3b82f6', color: 'white', padding: '12px 32px', borderRadius: 10, fontWeight: 700, textDecoration: 'none' }}>Register</a>
          </div>
        </div>
      </main>

      <footer style={{ background: 'rgba(13, 31, 74, 0.35)', borderTop: '1px solid rgba(255,255,255,0.15)' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '32px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 24 }}>
          <div>
            <h3 style={{ fontWeight: 700, marginBottom: 8, color: 'white' }}>Quick Links</h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: 14, lineHeight: '28px' }}>
              <li><a href="/login" style={{ color: '#dbeafe', textDecoration: 'none' }}>Login</a></li>
              <li><a href="/register" style={{ color: '#dbeafe', textDecoration: 'none' }}>Register</a></li>
              <li><a href="/status.html" style={{ color: '#dbeafe', textDecoration: 'none' }}>System Status</a></li>
              <li><a href="/security" style={{ color: '#dbeafe', textDecoration: 'none' }}>Security</a></li>
            </ul>
          </div>
          <div id="features">
            <h3 style={{ fontWeight: 700, marginBottom: 8, color: 'white' }}>Security Features</h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: 14, lineHeight: '28px' }}>
              <li>✅ End-to-End Encryption</li>
              <li>✅ Two-Factor Authentication</li>
              <li>✅ Location Tracking & IP Logging</li>
              <li>✅ Audit Logging</li>
              <li>✅ Admin Dashboard & RBAC</li>
              <li>✅ OWASP Top 10 Compliance</li>
            </ul>
          </div>
          <div id="contact">
            <h3 style={{ fontWeight: 700, marginBottom: 8, color: 'white' }}>Address</h3>
            <p style={{ margin: 0, fontSize: 14, color: '#bfdbfe' }}>Navrachana University, Vasna-Bhayli Road, Vadodara, Gujarat 391410</p>
            <p style={{ marginTop: 12, fontSize: 12, color: '#c7d2fe' }}>Created by: Aadi Shah, Pratyush Darji, Chirayu Vaghela, Jaival Patel</p>
          </div>
        </div>
        <div style={{ textAlign: 'center', fontSize: 12, color: '#c7d2fe', paddingBottom: 16 }}>© 2026 Secure Campus Portal</div>
      </footer>
    </div>
  );
}

function App() {
  const { initialize } = useAuthStore();

  React.useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          }
        />
        <Route
          path="/edit-profile"
          element={
            <ProtectedRoute>
              <EditProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security"
          element={
            <ProtectedRoute>
              <Security />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <Admin />
            </AdminRoute>
          }
        />
      </Routes>
      <Toaster position="top-right" />
    </>
  );
}

export default App;
