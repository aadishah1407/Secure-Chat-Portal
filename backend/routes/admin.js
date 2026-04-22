import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';

const router = express.Router();

// ============================================
// ADMIN DASHBOARD
// ============================================

// Get dashboard statistics (admin only)
router.get('/dashboard', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const verifiedUsers = await User.countDocuments({ isVerified: true });
    const twoFactorEnabled = await User.countDocuments({ twoFactorEnabled: true });

    const recentLogins = await AuditLog.find({ action: 'LOGIN' })
      .sort({ timestamp: -1 })
      .limit(10);

    res.json({
      statistics: {
        totalUsers,
        activeUsers,
        verifiedUsers,
        twoFactorEnabled,
      },
      recentLogins,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// USER MANAGEMENT
// ============================================

// Get all users (admin only)
router.get('/users', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, role, status } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
      ];
    }

    if (role) filter.role = role;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;

    const users = await User.find(filter)
      .select('-password -twoFactorSecret -backupCodes')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await User.countDocuments(filter);

    res.json({
      users,
      total,
      page,
      limit,
    });
  } catch (error) {
    next(error);
  }
});

// Get user details (admin only)
router.get('/users/:userId', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId)
      .select('-password -twoFactorSecret -backupCodes')
      .populate('loginHistory');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    next(error);
  }
});

// Disable user account (admin only)
router.put('/users/:userId/disable', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { reason } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isActive: false, updatedAt: new Date() },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Log audit event
    await AuditLog.create({
      userId: req.userId,
      action: 'USER_DELETED',
      details: {
        targetUserId: user._id,
        reason,
        ipAddress: req.ip,
      },
      riskLevel: 'high',
    });

    res.json({
      message: 'User account disabled',
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// Enable user account (admin only)
router.put('/users/:userId/enable', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isActive: true, updatedAt: new Date() },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      message: 'User account enabled',
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// Update user role (admin only)
router.put('/users/:userId/role', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { role } = req.body;

    if (!['student', 'admin', 'moderator'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { role, updatedAt: new Date() },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      message: 'User role updated',
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// SECURITY MONITORING
// ============================================

// Get login activity (admin only)
router.get('/activity/logins', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { page = 1, limit = 50, days = 30 } = req.query;
    const skip = (page - 1) * limit;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const logs = await AuditLog.find({
      action: 'LOGIN',
      timestamp: { $gte: startDate },
    })
      .populate('userId', 'firstName lastName email')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await AuditLog.countDocuments({
      action: 'LOGIN',
      timestamp: { $gte: startDate },
    });

    res.json({
      logs,
      total,
      page,
      limit,
    });
  } catch (error) {
    next(error);
  }
});

// Get security alerts (admin only)
router.get('/security/alerts', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const alerts = await AuditLog.find({
      riskLevel: { $in: ['medium', 'high', 'critical'] },
    })
      .populate('userId', 'firstName lastName email')
      .sort({ timestamp: -1 })
      .limit(100);

    res.json(alerts);
  } catch (error) {
    next(error);
  }
});

// Get IP address tracking (admin only)
router.get('/security/ip-tracking', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { userId } = req.query;
    const filter = { action: 'LOGIN' };

    if (userId) {
      filter.userId = userId;
    }

    const logs = await AuditLog.find(filter)
      .populate('userId', 'firstName lastName email')
      .select('userId details.ipAddress details.locationData timestamp')
      .sort({ timestamp: -1 })
      .limit(1000);

    res.json(logs);
  } catch (error) {
    next(error);
  }
});

// ============================================
// AUDIT LOGS
// ============================================

// Get audit logs (admin only)
router.get('/audit-logs', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const { page = 1, limit = 50, action, riskLevel, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    if (action) filter.action = action;
    if (riskLevel) filter.riskLevel = riskLevel;

    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.$gte = new Date(startDate);
      if (endDate) filter.timestamp.$lte = new Date(endDate);
    }

    const logs = await AuditLog.find(filter)
      .populate('userId', 'firstName lastName email')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await AuditLog.countDocuments(filter);

    res.json({
      logs,
      total,
      page,
      limit,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
