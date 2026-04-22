import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  // Basic Information
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    minlength: [2, 'First name must be at least 2 characters'],
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    minlength: [2, 'Last name must be at least 2 characters'],
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/@nuv\.ac\.in$/, 'Please use your official institutional email (@nuv.ac.in)'],
    index: true,
  },
  
  // Authentication
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false, // Don't return password by default
  },
  
  // Two-Factor Authentication
  twoFactorEnabled: {
    type: Boolean,
    default: false,
  },
  twoFactorSecret: {
    type: String,
    select: false, // Don't return secret by default
  },
  backupCodes: [{
    type: String,
    select: false,
  }],
  
  // Profile Information
  studentId: {
    type: String,
    required: [true, 'Student ID is required'],
    unique: true,
  },
  department: {
    type: String,
    required: true,
  },
  semester: {
    type: String,
    required: true,
  },
  phoneNumber: {
    type: String,
    required: true,
  },
  profileImage: {
    type: String,
    default: null,
  },
  
  // Security
  role: {
    type: String,
    enum: ['student', 'admin', 'moderator'],
    default: 'student',
  },
  
  // Location & Access Control
  locationVerified: {
    type: Boolean,
    default: false,
  },
  allowedLocations: [{
    latitude: Number,
    longitude: Number,
    radius: Number, // in meters
  }],
  
  // IP Address Tracking
  loginHistory: [{
    ipAddress: String,
    userAgent: String,
    timestamp: {
      type: Date,
      default: Date.now,
    },
    locationData: {
      country: String,
      city: String,
      latitude: Number,
      longitude: Number,
    },
    success: Boolean,
  }],
  
  // Session Management
  activeSessions: [{
    sessionId: String,
    ipAddress: String,
    createdAt: {
      type: Date,
      default: Date.now,
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: Date,
  }],
  
  // Account Status
  isActive: {
    type: Boolean,
    default: true,
  },
  isVerified: {
    type: Boolean,
    default: false,
  },
  verificationToken: {
    type: String,
    select: false,
  },
  verificationTokenExpires: Date,
  
  // Password Reset
  resetPasswordToken: {
    type: String,
    select: false,
  },
  resetPasswordExpires: Date,
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
  lastLogin: Date,
});

// ============================================
// INDEXES for Performance & Security
// ============================================

userSchema.index({ email: 1 });
userSchema.index({ studentId: 1 });
userSchema.index({ 'loginHistory.timestamp': -1 });
userSchema.index({ createdAt: -1 });

// ============================================
// MIDDLEWARE - Hash password before saving
// ============================================

userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// ============================================
// METHODS
// ============================================

// Compare password for login
userSchema.methods.comparePassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Add login history
userSchema.methods.addLoginHistory = function(ipAddress, userAgent, locationData, success) {
  this.loginHistory.push({
    ipAddress,
    userAgent,
    locationData,
    success,
    timestamp: new Date(),
  });
  
  // Keep only last 50 logins
  if (this.loginHistory.length > 50) {
    this.loginHistory = this.loginHistory.slice(-50);
  }
};

// Add active session
userSchema.methods.addSession = function(sessionId, ipAddress, expiresAt) {
  this.activeSessions.push({
    sessionId,
    ipAddress,
    expiresAt,
  });
};

// Remove expired sessions
userSchema.methods.removeExpiredSessions = function() {
  const now = new Date();
  this.activeSessions = this.activeSessions.filter(session => session.expiresAt > now);
};

// Get user data without sensitive fields
userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  delete obj.twoFactorSecret;
  delete obj.backupCodes;
  delete obj.verificationToken;
  delete obj.resetPasswordToken;
  return obj;
};

export default mongoose.model('User', userSchema);
