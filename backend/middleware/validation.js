import { body, param, query, validationResult } from 'express-validator';
import { validateMessageContent } from './messageFilter.js';

// Validation middleware wrapper
export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });
  }
  next();
};

// ============================================
// AUTH VALIDATIONS
// ============================================

export const validateRegister = [
  body('firstName').trim().notEmpty().withMessage('First name is required').isLength({ min: 2 }).withMessage('First name must be at least 2 characters'),
  body('lastName').trim().notEmpty().withMessage('Last name is required').isLength({ min: 2 }).withMessage('Last name must be at least 2 characters'),
  body('email').notEmpty().withMessage('Email is required').matches(/@nuv\.ac\.in$/).withMessage('Please use your official institutional email (@nuv.ac.in)'),
  body('password').notEmpty().withMessage('Password is required').isLength({ min: 8 }).withMessage('Password must be at least 8 characters').matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).withMessage('Password must contain uppercase, lowercase, number, and special character'),
  body('studentId').trim().notEmpty().withMessage('Student ID is required'),
  body('department').trim().notEmpty().withMessage('Department is required'),
  body('semester').isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  body('phoneNumber').isMobilePhone().withMessage('Valid phone number is required'),
];

export const validateLogin = [
  body('email').notEmpty().withMessage('Email is required').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

export const validatePasswordChange = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').notEmpty().withMessage('New password is required').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.newPassword) {
      throw new Error('Passwords do not match');
    }
    return true;
  }),
];

// New: contact verification validators
export const validateVerifyContact = [
  body('email').notEmpty().withMessage('Email is required').isEmail().withMessage('Valid email is required'),
  body('otp').notEmpty().withMessage('OTP is required').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits').isNumeric().withMessage('OTP must be numeric'),
];

export const validateResendVerification = [
  body('email').notEmpty().withMessage('Email is required').isEmail().withMessage('Valid email is required'),
];

// ============================================
// CHAT VALIDATIONS
// ============================================

export const validateMessage = [
  body('content').trim().notEmpty().withMessage('Message cannot be empty').isLength({ max: 5000 }).withMessage('Message cannot exceed 5000 characters').custom((value) => {
    const validation = validateMessageContent(value);
    if (!validation.isValid) {
      throw new Error(validation.error);
    }
    return true;
  }),
];

export const validateGroupChat = [
  body('name').trim().notEmpty().withMessage('Group name is required').isLength({ min: 3, max: 50 }).withMessage('Group name must be between 3 and 50 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
];

// ============================================
// COMMON VALIDATIONS
// ============================================

export const validateObjectId = [
  param('id').isMongoId().withMessage('Invalid ID format'),
];

export const validatePagination = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
];
