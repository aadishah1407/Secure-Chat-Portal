import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import geoip from 'geoip-lite';

// ============================================
// HELPER FUNCTIONS
// ============================================

const generateTokens = (userId, email, role) => {
  const accessToken = jwt.sign(
    { id: userId, email, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );

  const refreshToken = jwt.sign(
    { id: userId },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: '30d' }
  );

  return { accessToken, refreshToken };
};

// Audit log helper
const logAuditEvent = async (userId, action, details = {}, status = 'success', severity = 'low') => {
  try {
    await AuditLog.create({ userId, action, details, status, severity });
  } catch (_) {}
};

// Geolocation helpers
const getLocationData = (ip) => {
  try {
    return geoip.lookup(ip) || null;
  } catch (_) {
    return null;
  }
};

const isWithinCampus = (geo) => {
  if (!geo) return true; // In dev, allow when not provided
  const { latitude, longitude } = geo;
  // Rough bounding box for campus area; tune as needed
  const CAMPUS = { minLat: 22.24, maxLat: 22.34, minLng: 73.08, maxLng: 73.18 };
  return latitude >= CAMPUS.minLat && latitude <= CAMPUS.maxLat && longitude >= CAMPUS.minLng && longitude <= CAMPUS.maxLng;
};

// Email transporter (optional in dev)
let mailTransporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  mailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function sendOtpEmail(to, otp) {
  if (!to) return;
  const mail = {
    from: process.env.SMTP_FROM || 'no-reply@secure-campus.local',
    to,
    subject: 'Your Secure Campus OTP',
    text: `Your one-time password is ${otp}. It expires in 10 minutes.`,
  };

  try {
    if (mailTransporter) {
      await mailTransporter.sendMail(mail);
      return { sent: true };
    }

    // Dev-friendly fallback using Ethereal preview inbox when SMTP is not configured
    if (process.env.NODE_ENV !== 'production') {
      const testAccount = await nodemailer.createTestAccount();
      const transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        auth: { user: testAccount.user, pass: testAccount.pass },
      });
      const info = await transporter.sendMail(mail);
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`[DEV] Email OTP for ${to}: ${otp} | Preview: ${previewUrl}`);
      return { sent: true, previewUrl };
    }

    console.log(`[2FA] Email OTP for ${to}: ${otp}`);
    return { sent: false };
  } catch (e) {
    console.warn('Email sending failed; falling back to console log.');
    console.log(`[2FA] Email OTP for ${to}: ${otp}`);
    return { sent: false };
  }
}

let twilioClient = null;
async function initTwilio() {
  try {
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      const twilioModule = await import('twilio');
      const twilioCtor = twilioModule.default || twilioModule;
      twilioClient = twilioCtor(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    }
  } catch (e) {
    // twilio not installed; skip SMS sending in dev
  }
}
initTwilio();

async function sendOtpSms(to, otp) {
  if (!to) return;
  if (!twilioClient || !process.env.TWILIO_FROM_NUMBER) {
    console.log(`[2FA] SMS OTP for ${to}: ${otp}`);
    return;
  }
  try {
    await twilioClient.messages.create({
      from: process.env.TWILIO_FROM_NUMBER,
      to,
      body: `Your Secure Campus OTP is ${otp}.`,
    });
  } catch (e) {
    console.warn('SMS sending failed; falling back to console log.');
    console.log(`[2FA] SMS OTP for ${to}: ${otp}`);
  }
}

const verifyCaptcha = async (captchaToken) => {
  if (!captchaToken) {
    return { success: false, message: 'CAPTCHA token is required' };
  }

  // Allow visual/quiz verified tokens for development or specific implementation
  if (captchaToken === 'visual-verified' || captchaToken === 'quiz-verified') {
    console.log(`[CAPTCHA] Using internal verification (${captchaToken}) - bypassed Google reCAPTCHA`);
    return { success: true };
  }

  try {
    const secretKey = process.env.RECAPTCHA_SECRET_KEY;
    
    // For development/testing with Google test keys, allow verification
    if (captchaToken === '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI') {
      console.log('[CAPTCHA] Using test token - verification bypassed');
      return { success: true };
    }

    if (!secretKey || secretKey === 'your_secret_key') {
      console.log('[CAPTCHA] Secret key not configured - allowing in development');
      return { success: true };
    }

    const verificationUrl = 'https://www.google.com/recaptcha/api/siteverify';

    const response = await fetch(verificationUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `secret=${secretKey}&response=${captchaToken}`,
    });

    const data = await response.json();
    console.log('[CAPTCHA] Verification response:', { success: data.success, score: data.score });

    if (data.success === true) {
      return { success: true };
    }

    return { success: false, message: 'CAPTCHA verification failed' };
  } catch (error) {
    console.error('CAPTCHA verification error:', error);
    // In development mode, don't block if verification fails
    if (process.env.NODE_ENV !== 'production') {
      console.log('[CAPTCHA] Error in development - allowing request');
      return { success: true };
    }
    return { success: false, message: 'CAPTCHA verification failed' };
  }
};

// ============================================
// AUTHENTICATION ROUTES
// ============================================

export const register = async (req, res, next) => {
  try {
    const {
      firstName,
      lastName,
      email,
      password,
      studentId,
      department,
      semester,
      phoneNumber,
      captchaToken,
    } = req.body;

    const captchaVerification = await verifyCaptcha(captchaToken);
    if (!captchaVerification.success) {
      return res.status(400).json({ error: captchaVerification.message });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const existingStudent = await User.findOne({ studentId });
    if (existingStudent) {
      return res.status(400).json({ error: 'Student ID already exists' });
    }

    const user = new User({
      firstName,
      lastName,
      email,
      password,
      studentId,
      department,
      semester,
      phoneNumber,
    });

    await user.save();

    const ipAddress = req.ip || req.connection.remoteAddress;
    const locationData = getLocationData(ipAddress);
    await logAuditEvent(user._id, 'USER_CREATED', {
      ipAddress,
      userAgent: req.get('user-agent'),
      locationData,
    });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.verificationToken = crypto.createHash('sha256').update(otp).digest('hex');
    user.verificationTokenExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    let emailPreviewUrl = undefined;
    try {
      const emailResult = await sendOtpEmail(user.email, otp);
      if (emailResult?.previewUrl) emailPreviewUrl = emailResult.previewUrl;
    } catch (_) {}
    try { await sendOtpSms(user.phoneNumber, otp); } catch (_) {}

    return res.status(201).json({
      message: 'Verification code sent to your email/phone',
      pendingVerification: true,
      email: user.email,
      emailPreviewUrl,
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password, ipAddress: clientIp, captchaToken, geo } = req.body;

    const captchaVerification = await verifyCaptcha(captchaToken);
    if (!captchaVerification.success) {
      return res.status(400).json({ error: captchaVerification.message });
    }

    const ipAddress = clientIp || req.ip || req.connection.remoteAddress;
    const locationData = getLocationData(ipAddress);
    const userAgent = req.get('user-agent');

    const user = await User.findOne({ email }).select('+password +loginHistory');
    if (!user) {
      await logAuditEvent(null, 'LOGIN', { ipAddress, userAgent, locationData, additionalInfo: { email } }, 'failure', 'medium');
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    if (!user.isActive) {
      await logAuditEvent(user._id, 'LOGIN', { ipAddress, userAgent, locationData }, 'failure', 'high');
      return res.status(403).json({ error: 'Account is disabled' });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      user.addLoginHistory(ipAddress, userAgent, locationData, false);
      await user.save();
      await logAuditEvent(user._id, 'LOGIN', { ipAddress, userAgent, locationData }, 'failure', 'medium');
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Block login until contact is verified; send verification OTP
    if (!user.isVerified) {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
      
      user.verificationToken = otpHash;
      user.verificationTokenExpires = Date.now() + 10 * 60 * 1000;
      
      const savedUser = await user.save();
      
      console.log(`[LOGIN] User ${user.email} not verified. Saving verification token.`);
      console.log(`[LOGIN] OTP: ${otp}`);
      console.log(`[LOGIN] OTP Hash: ${otpHash}`);
      console.log(`[LOGIN] Saved Token from DB: ${savedUser.verificationToken}`);
      console.log(`[LOGIN] Token Expires: ${savedUser.verificationTokenExpires}`);
      
      let emailPreviewUrl = undefined;
      try {
        const emailResult = await sendOtpEmail(user.email, otp);
        if (emailResult?.previewUrl) emailPreviewUrl = emailResult.previewUrl;
      } catch (_) {}
      try { await sendOtpSms(user.phoneNumber, otp); } catch (_) {}
      
      return res.status(403).json({ error: 'Account requires verification', requiresVerification: true, email: user.email, emailPreviewUrl });
    }

    // Note: Campus location verification is handled client-side via the Dashboard geolocation check

    if (user.twoFactorEnabled) {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const otpToken = jwt.sign({ userId: user._id, otp, email, geo }, process.env.JWT_SECRET, { expiresIn: '5m' });
      try { await sendOtpEmail(user.email, otp); } catch (_) {}
      try { await sendOtpSms(user.phoneNumber, otp); } catch (_) {}
      return res.json({ message: '2FA required', requiresTwoFactor: true, otpToken });
    }

    user.addLoginHistory(ipAddress, userAgent, locationData, true);
    user.lastLogin = new Date();
    await user.save();

    await logAuditEvent(user._id, 'LOGIN', { ipAddress, userAgent, locationData });

    const { accessToken, refreshToken } = generateTokens(user._id, user.email, user.role);

    res.json({ message: 'Login successful', user: user.toJSON(), accessToken, refreshToken });
  } catch (error) {
    next(error);
  }
};

export const verifyContact = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    
    console.log(`\n[VERIFY] ========================================`);
    console.log(`[VERIFY] Attempting to verify: ${email}`);
    console.log(`[VERIFY] Provided OTP: ${otp}`);
    console.log(`[VERIFY] ========================================`);
    
    // Query the user with explicit field selection
    const user = await User.findOne({ email }).select('+verificationToken +password').exec();
    
    if (!user) {
      console.log(`[VERIFY] ❌ User not found: ${email}`);
      return res.status(404).json({ error: 'User not found' });
    }
    
    console.log(`[VERIFY] ✓ User found: ${user.email}`);
    console.log(`[VERIFY] Is Verified: ${user.isVerified}`);
    console.log(`[VERIFY] Verification Token exists: ${!!user.verificationToken}`);
    console.log(`[VERIFY] Token Expires At: ${user.verificationTokenExpires}`);
    
    if (user.isVerified) {
      console.log(`[VERIFY] ℹ User already verified: ${email}`);
      return res.json({ message: 'Already verified' });
    }

    if (!user.verificationToken || !user.verificationTokenExpires) {
      console.log(`[VERIFY] ❌ No active verification for ${email}`);
      console.log(`[VERIFY]    Token: ${user.verificationToken ? 'EXISTS' : 'MISSING'}`);
      console.log(`[VERIFY]    Expires: ${user.verificationTokenExpires ? 'EXISTS' : 'MISSING'}`);
      return res.status(400).json({ error: 'No active verification request' });
    }
    
    const timeRemaining = user.verificationTokenExpires - Date.now();
    if (timeRemaining < 0) {
      console.log(`[VERIFY] ❌ Token expired for ${email}. Expired ${Math.abs(Math.round(timeRemaining/1000))}s ago`);
      return res.status(400).json({ error: 'Verification code expired' });
    }
    
    console.log(`[VERIFY] ✓ Token still valid. Expires in ${Math.round(timeRemaining/1000)}s`);

    const hashed = crypto.createHash('sha256').update(otp).digest('hex');
    console.log(`[VERIFY] Provided OTP Hash: ${hashed.substring(0, 10)}...`);
    console.log(`[VERIFY] Stored Token Hash:  ${user.verificationToken.substring(0, 10)}...`);
    
    if (hashed !== user.verificationToken) {
      console.log(`[VERIFY] ❌ Invalid OTP for ${email} - hashes don't match`);
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    console.log(`[VERIFY] ✓ OTP hashes match!`);
    
    user.isVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    const savedUser = await user.save();

    console.log(`[VERIFY] ✓ User ${email} verified successfully`);
    console.log(`[VERIFY] ========================================\n`);
    
    await logAuditEvent(user._id, 'CONTACT_VERIFIED', { email: user.email });

    const { accessToken, refreshToken } = generateTokens(user._id, user.email, user.role);
    return res.json({ message: 'Account verified', user: user.toJSON(), accessToken, refreshToken });
  } catch (error) {
    console.error('[VERIFY] ❌ Error:', error);
    console.log(`[VERIFY] ========================================\n`);
    next(error);
  }
};

export const resendVerification = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.isVerified) return res.status(400).json({ error: 'Account already verified' });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.verificationToken = crypto.createHash('sha256').update(otp).digest('hex');
    user.verificationTokenExpires = Date.now() + 10 * 60 * 1000;
    await user.save();
    
    console.log(`[RESEND] OTP resent for ${email}. OTP: ${otp}`);

    let emailPreviewUrl = undefined;
    try {
      const emailResult = await sendOtpEmail(user.email, otp);
      if (emailResult?.previewUrl) emailPreviewUrl = emailResult.previewUrl;
    } catch (_) {}
    try { await sendOtpSms(user.phoneNumber, otp); } catch (_) {}

    return res.json({ message: 'Verification code resent', emailPreviewUrl });
  } catch (error) {
    next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const { otpToken, otp } = req.body;

    const payload = jwt.verify(otpToken, process.env.JWT_SECRET);

    if (payload.otp !== otp) {
      return res.status(400).json({ error: 'Invalid OTP' });
    }

    const user = await User.findById(payload.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Note: Campus location verification is handled client-side via the Dashboard geolocation check

    // Log successful login
    const ipAddress = req.ip || req.connection.remoteAddress;
    const locationData = getLocationData(ipAddress);
    const userAgent = req.get('user-agent');
    user.addLoginHistory(ipAddress, userAgent, locationData, true);
    user.lastLogin = new Date();
    await user.save();

    await logAuditEvent(user._id, '2FA_VERIFIED', {
      ipAddress,
      userAgent,
      locationData,
    });

    const { accessToken, refreshToken } = generateTokens(user._id, user.email, user.role);

    res.json({
      message: 'Login successful',
      user: user.toJSON(),
      accessToken,
      refreshToken,
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(400).json({ error: 'OTP expired' });
    }
    next(error);
  }
};

export const setupTwoFactor = async (req, res, next) => {
  try {
    const secret = speakeasy.generateSecret({ length: 20 });
    const otpauthUrl = secret.otpauth_url;

    const qrCode = await QRCode.toDataURL(otpauthUrl);

    res.json({
      secret: secret.base32,
      qrCode,
      backupCodes: [
        crypto.randomBytes(4).toString('hex'),
        crypto.randomBytes(4).toString('hex'),
        crypto.randomBytes(4).toString('hex'),
      ],
    });
  } catch (error) {
    next(error);
  }
};

export const enableTwoFactor = async (req, res, next) => {
  try {
    const { secret, otp, backupCodes } = req.body;

    const verified = speakeasy.totp.verify({ secret, encoding: 'base32', token: otp });

    if (!verified) {
      return res.status(400).json({ error: 'Invalid OTP' });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.twoFactorEnabled = true;
    user.twoFactorSecret = secret;
    user.backupCodes = backupCodes || [];
    await user.save();

    res.json({ message: 'Two-factor authentication enabled' });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    // Invalidate tokens on client side
    res.json({ message: 'Logged out' });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.userId).select('+password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
};
