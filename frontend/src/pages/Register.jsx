import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import VisualCaptcha from '../components/VisualCaptcha';

// Password strength checker function
const checkPasswordStrength = (password) => {
  if (!password) {
    return { strength: 'none', message: '', color: 'gray' };
  }

  const hasNumber = /\d/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasUppercase = /[A-Z]/.test(password);
  const hasSpecialChar = /[@$!%*?&]/.test(password);
  const isLongEnough15 = password.length >= 15;
  const isLongEnough8 = password.length >= 8;

  // Strong: 15+ characters OR (8+ with number + lowercase)
  const isStrong = isLongEnough15 || (isLongEnough8 && hasNumber && hasLowercase);

  if (isStrong) {
    return {
      strength: 'strong',
      message: '✅ Strong Password',
      color: 'green'
    };
  }

  // Moderate: 8+ characters with at least number and lowercase (but not 15)
  const isModerate = isLongEnough8 && hasNumber && hasLowercase;

  if (isModerate) {
    return {
      strength: 'moderate',
      message: '⚠️ Moderate Password',
      color: 'yellow'
    };
  }

  // Weak: anything else
  return {
    strength: 'weak',
    message: '❌ Weak Password - Min 15 chars OR (8+ chars with number & lowercase)',
    color: 'red'
  };
};

export default function Register() {
  const navigate = useNavigate();
  const { register, loading, error } = useAuthStore((s) => ({
    register: s.register,
    loading: s.loading,
    error: s.error,
  }));

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    studentId: '',
    department: '',
    semester: '',
    phoneNumber: '',
  });
  const [message, setMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState(null);
  const [passwordStrength, setPasswordStrength] = useState({ strength: 'none', message: '', color: 'gray' });
  const [useQuizCaptcha, setUseQuizCaptcha] = useState(true);

  useEffect(() => {
    // Initialize with quiz CAPTCHA enabled
    setUseQuizCaptcha(true);
  }, []);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));

    // Check password strength in real-time
    if (name === 'password') {
      setPasswordStrength(checkPasswordStrength(value));
    }
  }

  const handleQuizSuccess = (success) => {
    if (success) {
      setCaptchaToken('quiz-verified');
    }
  };

  const handleQuizReset = () => {
    setCaptchaToken(null);
  };

  async function onSubmit(e) {
    e.preventDefault();
    setMessage('');

    // Validate password strength
    if (passwordStrength.strength !== 'strong') {
      setMessage('❌ Password is not strong enough. Please use a stronger password.');
      return;
    }
    
    if (!captchaToken) {
      setMessage('Please complete the security verification');
      return;
    }

    const result = await register({ ...form, captchaToken });
    if (result?.pendingVerification) {
      setMessage('Registration successful. Please verify your email.');
      const query = new URLSearchParams({ email: result.email, pendingVerification: 'true' });
      if (result.emailPreviewUrl) query.set('preview', result.emailPreviewUrl);
      navigate(`/login?${query.toString()}`);
    } else if (result?.error) {
      setMessage(result.error);
      // Reset CAPTCHA on error
      setCaptchaToken(null);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Create Your Account</h1>
          <p className="text-gray-600 mb-6">Register to access the Secure Campus Portal</p>

          {message && <div className="mb-4 p-3 bg-blue-50 text-blue-700 rounded">{message}</div>}
          {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded">{error}</div>}

          <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
              <input name="firstName" value={form.firstName} onChange={onChange} required className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <input name="lastName" value={form.lastName} onChange={onChange} required className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" name="email" value={form.email} onChange={onChange} required className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input type="password" name="password" value={form.password} onChange={onChange} required className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              {form.password && (
                <div className={`mt-2 p-2 rounded text-sm font-semibold ${
                  passwordStrength.color === 'green' ? 'text-green-700 bg-green-100' :
                  passwordStrength.color === 'yellow' ? 'text-yellow-700 bg-yellow-100' :
                  passwordStrength.color === 'red' ? 'text-red-700 bg-red-100' :
                  'text-gray-700 bg-gray-100'
                }`}>
                  {passwordStrength.message}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Enrollment ID (5-12 characters)</label>
              <input name="studentId" value={form.studentId} onChange={onChange} required minLength="5" maxLength="12" placeholder="e.g., 1234567890" className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition ${
                form.studentId.length >= 5 && form.studentId.length <= 12 ? 'border-green-500 focus:ring-green-500' :
                form.studentId.length > 0 && (form.studentId.length < 5 || form.studentId.length > 12) ? 'border-red-500 focus:ring-red-500' :
                'border-gray-300 focus:ring-blue-500'
              }`} />
              {form.studentId && (form.studentId.length < 5 || form.studentId.length > 12) && (
                <p className="text-red-600 text-sm mt-1">❌ Enrollment ID must be 5-12 characters (currently {form.studentId.length})</p>
              )}
              {form.studentId.length >= 5 && form.studentId.length <= 12 && (
                <p className="text-green-600 text-sm mt-1">✅ Valid Enrollment ID</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
              <select name="department" value={form.department} onChange={onChange} required className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select Department</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Business Administration">Business Administration(BBA)</option>
                <option value="Law">Law</option>
                <option value="Mechanical">Mechanical</option>
                <option value="Civil">Civil</option>
                <option value="Electrical">Electrical</option>
                <option value="Chemical">Chemical</option>
                <option value="Architecture">Architecture</option>
                <option value="Liberal Studies">Liberal Studies</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Semester</label>
              <select name="semester" value={form.semester} onChange={onChange} required className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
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
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
              <input name="phoneNumber" value={form.phoneNumber} onChange={onChange} className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Security Verification</label>
              {useQuizCaptcha ? (
                <VisualCaptcha onSuccess={handleQuizSuccess} onReset={handleQuizReset} />
              ) : (
                <div className="p-4 bg-gray-100 rounded text-gray-700 text-sm">Loading security verification...</div>
              )}
            </div>

            <div className="md:col-span-2">
              <button type="submit" disabled={loading || !captchaToken || passwordStrength.strength !== 'strong'} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 disabled:opacity-50">
                {loading ? 'Registering...' : 'Register'}
              </button>
            </div>

            <div className="md:col-span-2">
              <button type="button" onClick={() => navigate('/')} className="w-full bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg transition duration-200">
                Back to Home
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
