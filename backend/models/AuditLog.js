import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  action: {
    type: String,
    required: true,
    enum: [
      'LOGIN',
      'LOGOUT',
      'PASSWORD_CHANGE',
      '2FA_ENABLED',
      '2FA_DISABLED',
      'USER_CREATED',
      'USER_DELETED',
      'USER_UPDATED',
      'MESSAGE_SENT',
      'MESSAGE_DELETED',
      'GROUP_CREATED',
      'GROUP_DELETED',
      'MEMBER_ADDED',
      'MEMBER_REMOVED',
      'CONTENT_MODERATED',
      'SECURITY_ALERT',
    ],
  },
  details: {
    ipAddress: String,
    userAgent: String,
    locationData: {
      country: String,
      city: String,
      latitude: Number,
      longitude: Number,
    },
    additionalInfo: mongoose.Schema.Types.Mixed,
  },
  status: {
    type: String,
    enum: ['success', 'failure', 'warning'],
    default: 'success',
  },
  riskLevel: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'low',
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// Index for efficient querying
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ riskLevel: 1, timestamp: -1 });
auditLogSchema.index({ timestamp: -1 });

// TTL Index - automatically delete logs after 90 days
auditLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 7776000 });

export default mongoose.model('AuditLog', auditLogSchema);
