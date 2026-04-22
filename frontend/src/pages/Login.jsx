import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import toast from 'react-hot-toast';
import VisualCaptcha from '../components/VisualCaptcha';
import { requestLocationAccess, isWithinCampus, CAMPUS_LOCATION } from '../utils/locationUtils';


function LegacyLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, verifyOtp, verifyContact, resendVerification, isLoading } = useAuthStore();
  const [step, setStep] = useState('credentials'); // 'credentials' | '2fa' | 'verify'
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [otp, setOtp] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (location.state?.verifyEmail) {
      setFormData(prev => ({ ...prev, email: location.state.verifyEmail }));
      setStep('verify');
      toast.success('We emailed you a 6‑digit verification code');
    }
  }, [location.state]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});

    if (!formData.email || !formData.password) {
      setErrors({
        email: !formData.email ? 'Email is required' : '',
        password: !formData.password ? 'Password is required' : '',
      });
      return;
    }

    const result = await login({ email: formData.email, password: formData.password });

    if (result?.requiresTwoFactor) {
      setOtpToken(result.otpToken);
      setStep('2fa');
      toast.success('OTP sent to your registered email');
    } else if (result?.requiresVerification) {
      setStep('verify');
      toast('Your account needs verification. Enter the code from email.', { icon: '✉️' });
    } else if (result?.success) {
      toast.success('Login successful!');
      navigate('/dashboard');
    } else if (result?.error) {
      toast.error(result.error);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    if (!otp.trim()) {
      setErrors({ otp: 'OTP is required' });
      return;
    }

    const result = await verifyOtp(otpToken, otp);
    if (result.success) {
      toast.success('2FA verification successful!');
      navigate('/dashboard');
    } else {
      toast.error(result.error);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!otp.trim()) {
      setErrors({ otp: 'Verification code is required' });
      return;
    }

    const result = await verifyContact({ email: formData.email, otp });
    if (result.success) {
      toast.success('Email verified and logged in!');
      navigate('/dashboard');
    } else {
      toast.error(result.error);
    }
  };

  const handleResend = async () => {
    if (!formData.email) {
      toast.error('Enter your email first');
      return;
    }
    const res = await resendVerification({ email: formData.email });
    if (res.success) {
      toast.success('Verification code resent');
    } else {
      toast.error(res.error);
    }
  };

  if (step === '2fa') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
          <div className="p-8">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Two-Factor Authentication</h1>
            <p className="text-gray-600 mb-6">Enter the OTP sent to your email</p>

            <form onSubmit={handleOtpSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">OTP</label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="000000"
                  maxLength="6"
                  className={`w-full px-4 py-2 text-2xl tracking-widest text-center border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.otp ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.otp && <p className="text-red-500 text-xs mt-1">{errors.otp}</p>}
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 disabled:opacity-50"
              >
                Verify OTP
              </button>
            </form>

            <button
              onClick={() => setStep('credentials')}
              className="w-full mt-4 text-blue-600 hover:text-blue-700 font-semibold"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'verify') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
          <div className="p-8">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Verify Your Email</h1>
            <p className="text-gray-600 mb-6">Enter the 6-digit code sent to {formData.email}</p>

            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Verification Code</label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="000000"
                  maxLength="6"
                  className={`w-full px-4 py-2 text-2xl tracking-widest text-center border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.otp ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.otp && <p className="text-red-500 text-xs mt-1">{errors.otp}</p>}
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 disabled:opacity-50"
              >
                Verify Email
              </button>
            </form>

            <div className="flex items-center justify-between mt-4">
              <button onClick={() => setStep('credentials')} className="text-blue-600 hover:text-blue-700 font-semibold">Back</button>
              <button onClick={handleResend} className="text-gray-600 hover:text-gray-800">Resend code</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Secure Campus Portal</h1>
          <p className="text-gray-600 mb-6">Sign in to your account</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="yourname@nuv.ac.in"
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.email ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.password ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 disabled:opacity-50"
            >
              Sign In
            </button>
          </form>

          <p className="text-center text-gray-600 mt-6">
            Don't have an account?{' '}
            <Link to="/register" className="text-blue-600 hover:text-blue-700 font-semibold">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, verifyContact, resendVerification, loading, error, setLocationVerified } = useAuthStore((s) => ({
    login: s.login,
    verifyContact: s.verifyContact,
    resendVerification: s.resendVerification,
    loading: s.loading,
    error: s.error,
    setLocationVerified: s.setLocationVerified
  }));

  const [step, setStep] = useState('login'); // 'login' | 'verify' | 'location'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [emailPreviewUrl, setEmailPreviewUrl] = useState('');
  const [message, setMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaLoaded, setCaptchaLoaded] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const prefillEmail = params.get('email');
    const pending = params.get('pendingVerification');
    const preview = params.get('preview');
    if (prefillEmail) setEmail(prefillEmail);
    if (pending === 'true') {
      setStep('verify');
      setMessage('Verification required. Enter the OTP sent to your email.');
    }
    if (preview) setEmailPreviewUrl(preview);
    
    // Set CAPTCHA as loaded after component mounts
    setCaptchaLoaded(true);
  }, [location.search]);

  async function handleLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    setMessage('');
    
    if (!captchaToken) {
      setMessage('Please complete the CAPTCHA verification');
      return;
    }

    setStep('location');
    setLocationLoading(true);

    try {
      const position = await requestLocationAccess();
      const isInCampus = isWithinCampus(position.latitude, position.longitude);
      
      if (!isInCampus) {
        toast.error(
          `❌ Access Denied!\n\nYou are outside campus.\n\n` +
          `Your location: ${position.latitude.toFixed(6)}, ${position.longitude.toFixed(6)}\n` +
          `Campus location: ${CAMPUS_LOCATION.latitude}, ${CAMPUS_LOCATION.longitude}\n` +
          `Allowed radius: ${CAMPUS_LOCATION.radiusMeters} meters`,
          { duration: 5000 }
        );
        setMessage('Access Denied. You must be on campus to login.');
        setStep('login');
        setLocationLoading(false);
        return;
      }
      
      setLocationVerified(true);
      toast.success('✅ Location verified!');
      
      // Proceed with actual login
      const result = await login({ email, password, captchaToken });
      if (result?.requiresVerification) {
        setStep('verify');
        if (result.emailPreviewUrl) setEmailPreviewUrl(result.emailPreviewUrl);
        setMessage('Your account is not verified. Enter the OTP sent to your email.');
        setCaptchaKey(prev => prev + 1);
        setCaptchaToken(null);
      } else if (result?.success) {
        setMessage('Login successful! Redirecting...');
        navigate('/dashboard');
      } else if (result?.error) {
        setMessage(result.error);
        setStep('login');
        setCaptchaKey(prev => prev + 1);
        setCaptchaToken(null);
      }
    } catch (err) {
      setMessage(err.message || 'Location access failed');
      setLocationLoading(false);
      // We purposefully keep it in 'location' step here so they can retry, 
      // since locationLoading is now false, it will show the text & retry button.
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    setMessage('');
    const result = await verifyContact({ email, otp });
    if (result?.success) {
      setMessage('Verification successful. Logged in.');
      navigate('/dashboard');
    } else if (result?.error) {
      setMessage(result.error);
    }
  }

  async function handleResend(e) {
    e.preventDefault();
    setMessage('');
    const result = await resendVerification({ email });
    if (result?.success) {
      setMessage('Verification code resent. Check your email.');
      if (result.emailPreviewUrl) setEmailPreviewUrl(result.emailPreviewUrl);
    } else if (result?.error) {
      setMessage(result.error);
    }
  }

  if (step === 'location') {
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

          {!locationLoading && (
            <div className="space-y-4">
              <button
                onClick={handleLogin}
                className="w-full bg-blue-400 hover:bg-blue-300 text-blue-900 px-6 py-2 rounded-lg font-bold transition transform hover:scale-105"
              >
                🔄 Retry Location Access
              </button>
              <button
                onClick={() => setStep('login')}
                className="w-full bg-transparent hover:bg-blue-700 border border-blue-400 text-blue-100 px-6 py-2 rounded-lg font-bold transition"
              >
                Back to Login
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Secure Campus Portal</h1>
          <p className="text-gray-600 mb-6">Sign in to your account</p>

          {message && <div className="mb-4 p-3 bg-blue-50 text-blue-700 rounded">{message}</div>}
          {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded">{error}</div>}

          {step === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Security Verification</label>
                {captchaLoaded ? (
                  <VisualCaptcha 
                    onSuccess={() => setCaptchaToken('visual-verified')} 
                    onReset={() => setCaptchaToken(null)}
                  />
                ) : (
                  <div className="p-4 bg-gray-100 rounded text-gray-700 text-sm">Loading security verification...</div>
                )}
              </div>
              <button type="submit" disabled={loading || !captchaToken} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 disabled:opacity-50">
                {loading ? 'Logging in...' : 'Login'}
              </button>
              <button type="button" onClick={() => navigate('/')} className="w-full bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg transition duration-200">
                Back to Home
              </button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerify} className="space-y-4">
              <div className="text-sm text-gray-600">We sent a 6-digit OTP to {email}. Enter it below.</div>
              {emailPreviewUrl ? (
                <div>
                  <a className="text-blue-600 hover:text-blue-700" href={emailPreviewUrl} target="_blank" rel="noopener noreferrer">Open email preview</a>
                </div>
              ) : null}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">One-Time Password (OTP)</label>
                <input type="text" inputMode="numeric" pattern="\d{6}" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} required maxLength="6" placeholder="000000" className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex items-center gap-2">
                <button type="submit" disabled={loading} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 disabled:opacity-50">Verify</button>
                <button onClick={handleResend} disabled={loading} type="button" className="px-4 py-2 border rounded-lg hover:bg-gray-50">Resend Code</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
