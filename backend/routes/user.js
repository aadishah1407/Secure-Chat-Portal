import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validation.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';

const router = express.Router();

// ============================================
// USER MANAGEMENT
// ============================================

// Get all users (for chat)
router.get('/list', authenticate, async (req, res, next) => {
  try {
    const users = await User.find(
      { _id: { $ne: req.userId } },
      'firstName lastName email studentId department profileImage'
    ).lean();
    
    res.json(users);
  } catch (error) {
    next(error);
  }
});

// Get current user profile
router.get('/profile', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user.toJSON());
  } catch (error) {
    next(error);
  }
});

// Update user profile with image support
router.put('/profile', authenticate, async (req, res, next) => {
  try {
    console.log('\n=== PROFILE UPDATE REQUEST ===');
    console.log('User ID:', req.userId);
    console.log('Request Body:', req.body);
    console.log('Request Files:', req.files ? Object.keys(req.files) : 'none');

    const user = await User.findById(req.userId);
    if (!user) {
      console.log('❌ User not found');
      return res.status(404).json({ error: 'User not found' });
    }

    const allowedFields = ['firstName', 'lastName', 'phoneNumber', 'department', 'semester', 'studentId'];
    let hasChanges = false;

    // Process allowed fields from request body
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        // Only update if it's different and not empty (unless it's already empty)
        if (user[field] !== req.body[field] && req.body[field] !== '') {
          console.log(`✓ Updating ${field}: ${user[field]} -> ${req.body[field]}`);
          user[field] = req.body[field];
          hasChanges = true;
        }
      }
    });

    // Special check for studentId uniqueness
    if (req.body.studentId && req.body.studentId !== user.studentId) {
      console.log('Checking for duplicate studentId:', req.body.studentId);
      const existingUser = await User.findOne({ 
        studentId: req.body.studentId,
        _id: { $ne: req.userId }
      });
      
      if (existingUser) {
        console.log('❌ Enrollment ID already in use');
        return res.status(400).json({ error: 'Enrollment ID already in use by another user' });
      }

      // Validate studentId length
      if (req.body.studentId.length < 5 || req.body.studentId.length > 12) {
        console.log('❌ Invalid studentId length:', req.body.studentId.length);
        return res.status(400).json({ error: 'Enrollment ID must be 5-12 characters' });
      }
    }

    // Handle profile image from FormData file upload
    if (req.files && req.files.profileImage) {
      console.log('Processing profile image...');
      const imageFile = req.files.profileImage;
      try {
        user.profileImage = `data:${imageFile.mimetype};base64,${imageFile.data.toString('base64')}`;
        hasChanges = true;
        console.log('✓ Image processed successfully');
      } catch (imgError) {
        console.error('❌ Image processing error:', imgError);
        return res.status(400).json({ error: 'Failed to process image' });
      }
    }

    if (hasChanges) {
      user.updatedAt = new Date();
      console.log('Saving user changes to database...');
      await user.save();
      console.log('✓ User saved successfully');
    } else {
      console.log('No changes detected, skipping save');
    }

    res.json({
      message: 'Profile updated successfully',
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('❌ Profile update error:', error.message);
    next(error);
  }
});

// Get login history
router.get('/login-history', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('loginHistory');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const history = user.loginHistory.slice(-20).reverse();
    res.json(history);
  } catch (error) {
    next(error);
  }
});

// Get active sessions
router.get('/sessions', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('activeSessions');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.removeExpiredSessions();
    await user.save();

    res.json(user.activeSessions);
  } catch (error) {
    next(error);
  }
});

// Logout from specific session
router.delete('/sessions/:sessionId', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.activeSessions = user.activeSessions.filter(
      s => s.sessionId !== req.params.sessionId
    );
    await user.save();

    res.json({ message: 'Session terminated' });
  } catch (error) {
    next(error);
  }
});

// Logout from all sessions
router.post('/sessions/logout-all', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.activeSessions = [];
    await user.save();

    res.json({ message: 'Logged out from all sessions' });
  } catch (error) {
    next(error);
  }
});

// Add trusted location
router.post('/locations', authenticate, async (req, res, next) => {
  try {
    const { latitude, longitude, radius } = req.body;

    if (!latitude || !longitude || !radius) {
      return res.status(400).json({ error: 'Latitude, longitude, and radius are required' });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.allowedLocations.push({ latitude, longitude, radius });
    await user.save();

    res.status(201).json({
      message: 'Location added successfully',
      locations: user.allowedLocations,
    });
  } catch (error) {
    next(error);
  }
});

// Get trusted locations
router.get('/locations', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('allowedLocations');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user.allowedLocations);
  } catch (error) {
    next(error);
  }
});

// Delete trusted location
router.delete('/locations/:index', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.allowedLocations.splice(req.params.index, 1);
    await user.save();

    res.json({
      message: 'Location removed successfully',
      locations: user.allowedLocations,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
