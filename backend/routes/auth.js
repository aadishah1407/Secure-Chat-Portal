import express from 'express';
import {
  register,
  login,
  verifyOtp,
  setupTwoFactor,
  enableTwoFactor,
  logout,
  changePassword,
  verifyContact,
  resendVerification,
} from '../controllers/authController.js';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import {
  validateRegister,
  validateLogin,
  validatePasswordChange,
  validate,
  validateVerifyContact,
  validateResendVerification,
} from '../middleware/validation.js';
import crypto from 'crypto';

const router = express.Router();

// Public routes
router.post('/register', validateRegister, validate, register);
router.post('/login', validateLogin, validate, login);
router.post('/verify-otp', verifyOtp);
router.post('/verify-contact', validateVerifyContact, validate, verifyContact);
router.post('/resend-verification', validateResendVerification, validate, resendVerification);

// Debug endpoint for checking user verification status
router.post('/debug-verify-status', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const user = await User.findOne({ email }).select('+verificationToken');
    if (!user) return res.status(404).json({ error: 'User not found' });

    return res.json({
      email: user.email,
      isVerified: user.isVerified,
      hasVerificationToken: !!user.verificationToken,
      verificationToken: user.verificationToken || 'none',
      verificationTokenExpires: user.verificationTokenExpires,
      expiresIn: user.verificationTokenExpires ? Math.round((user.verificationTokenExpires - Date.now()) / 1000) + ' seconds' : 'N/A',
      currentTime: new Date(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Debug endpoint for testing OTP verification
router.post('/debug-verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required' });

    const user = await User.findOne({ email }).select('+verificationToken');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const hashed = crypto.createHash('sha256').update(otp).digest('hex');
    
    return res.json({
      email: user.email,
      providedOTP: otp,
      providedOTPHash: hashed,
      storedTokenHash: user.verificationToken || 'none',
      tokenMatch: hashed === user.verificationToken,
      isVerified: user.isVerified,
      tokenExpired: Date.now() > user.verificationTokenExpires,
      expiresAt: user.verificationTokenExpires,
      currentTime: new Date(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Debug endpoint for CAPTCHA testing (remove in production)
router.post('/test-captcha', async (req, res) => {
  const { captchaToken } = req.body;
  if (!captchaToken) {
    return res.status(400).json({ error: 'CAPTCHA token is required' });
  }

  try {
    const secretKey = process.env.RECAPTCHA_SECRET_KEY;
    
    // For development/testing with Google test keys, allow verification
    if (captchaToken === '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI') {
      console.log('[CAPTCHA] Using test token - verification bypassed');
      return res.json({ success: true, message: 'Test token verified' });
    }

    if (!secretKey || secretKey === 'your_secret_key') {
      console.log('[CAPTCHA] Secret key not configured - allowing in development');
      return res.json({ success: true, message: 'Development mode - verification skipped', warning: 'Configure RECAPTCHA_SECRET_KEY in .env' });
    }

    const verificationUrl = 'https://www.google.com/recaptcha/api/siteverify';
    const response = await fetch(verificationUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `secret=${secretKey}&response=${captchaToken}`,
    });

    const data = await response.json();
    console.log('[CAPTCHA TEST] Verification response:', data);

    return res.json({ success: data.success, data });
  } catch (error) {
    console.error('CAPTCHA test error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Protected routes
router.post('/setup-2fa', authenticate, setupTwoFactor);
router.post('/enable-2fa', authenticate, enableTwoFactor);
router.post('/logout', authenticate, logout);
router.post('/change-password', authenticate, validatePasswordChange, validate, changePassword);

export default router;
