import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // Do NOT persist plaintext content; keep it non-selectable/optional for legacy
  content: {
    type: String,
    required: false,
    maxlength: 5000,
    select: false,
  },
  encryptedContent: {
    type: String,
    required: true, // Store encrypted content only
  },
  encryptionKey: String,
  timestamp: {
    type: Date,
    default: Date.now,
  },
  isEdited: {
    type: Boolean,
    default: false,
  },
  editedAt: Date,
  isDeleted: {
    type: Boolean,
    default: false,
  },
  deletedAt: Date,
});

// One-to-One Chat Schema
const oneToOneChatSchema = new mongoose.Schema({
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  }],
  messages: [messageSchema],
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Compound index to prevent duplicate chats between same two users
oneToOneChatSchema.index({ participants: 1 }, { unique: true });
oneToOneChatSchema.index({ createdAt: -1 });

// Group Chat Schema
const groupChatSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: [3, 'Group name must be at least 3 characters'],
    maxlength: [50, 'Group name cannot exceed 50 characters'],
  },
  description: {
    type: String,
    maxlength: 500,
  },
  groupImage: String,
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  members: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'moderator', 'member'],
      default: 'member',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  }],
  messages: [messageSchema],
  settings: {
    isPrivate: {
      type: Boolean,
      default: true,
    },
    allowedToPost: {
      type: String,
      enum: ['everyone', 'admins_only'],
      default: 'everyone',
    },
    allowedToInvite: {
      type: String,
      enum: ['everyone', 'admins_only'],
      default: 'admins_only',
    },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

groupChatSchema.index({ createdAt: -1 });
groupChatSchema.index({ 'members.userId': 1 });
groupChatSchema.index({ createdBy: 1 });

// ============================================
// METHODS
// ============================================

// Add message to one-to-one chat
oneToOneChatSchema.methods.addMessage = function(senderId, encryptedContent) {
  this.messages.push({
    senderId,
    encryptedContent,
    timestamp: new Date(),
  });
  this.updatedAt = new Date();
};

// Add message to group chat
groupChatSchema.methods.addMessage = function(senderId, encryptedContent) {
  this.messages.push({
    senderId,
    encryptedContent,
    timestamp: new Date(),
  });
  this.updatedAt = new Date();
};

// Add member to group
groupChatSchema.methods.addMember = function(userId, role = 'member') {
  if (!this.members.find(m => m.userId.toString() === userId.toString())) {
    this.members.push({
      userId,
      role,
      joinedAt: new Date(),
    });
  }
};

// Remove member from group
groupChatSchema.methods.removeMember = function(userId) {
  this.members = this.members.filter(m => m.userId.toString() !== userId.toString());
};

// Check if user is member
groupChatSchema.methods.isMember = function(userId) {
  return this.members.some(m => m.userId.toString() === userId.toString() && m.isActive);
};

// Check if user is admin
groupChatSchema.methods.isAdmin = function(userId) {
  const member = this.members.find(m => m.userId.toString() === userId.toString());
  return member && (member.role === 'admin' || this.createdBy.toString() === userId.toString());
};

export const OneToOneChat = mongoose.model('OneToOneChat', oneToOneChatSchema);
export const GroupChat = mongoose.model('GroupChat', groupChatSchema);
