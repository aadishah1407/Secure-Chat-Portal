import express from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/auth.js';
import { validate, validateMessage, validateGroupChat } from '../middleware/validation.js';
import { validateMessageContent } from '../middleware/messageFilter.js';
import { OneToOneChat, GroupChat } from '../models/Chat.js';
import User from '../models/User.js';
import crypto from 'crypto';

const router = express.Router();

// ============================================
// ENCRYPTION HELPER
// ============================================

const encryptMessage = (message, encryptionKey) => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(encryptionKey), iv);
  let encrypted = cipher.update(message, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
};

const decryptMessage = (encryptedMessage, encryptionKey) => {
  const [iv, encrypted] = encryptedMessage.split(':');
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(encryptionKey), Buffer.from(iv, 'hex'));
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

const mapAndDecryptMessages = (messages) => {
  const encryptionKey = crypto.scryptSync(process.env.JWT_SECRET, 'salt', 32);
  return messages.map((m) => ({
    _id: m._id,
    senderId: m.senderId,
    content: (() => {
      try { return decryptMessage(m.encryptedContent, encryptionKey); } catch { return ''; }
    })(),
    timestamp: m.timestamp,
    isEdited: m.isEdited,
    editedAt: m.editedAt,
    isDeleted: m.isDeleted,
    deletedAt: m.deletedAt,
  }));
};

// ============================================
// ONE-TO-ONE CHAT
// ============================================

// Get or create one-to-one chat
router.get('/one-to-one/:recipientId', authenticate, async (req, res, next) => {
  try {
    const { recipientId } = req.params;
    const userId = req.userId;

    // Verify recipient exists and is a student
    const recipient = await User.findById(recipientId);
    if (!recipient) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Find existing chat or create new one
    let chat = await OneToOneChat.findOne({
      participants: { $all: [userId, recipientId] },
    }).populate('participants', 'firstName lastName email profileImage');

    if (!chat) {
      chat = new OneToOneChat({
        participants: [userId, recipientId],
      });
      await chat.save();
    }

    res.json(chat);
  } catch (error) {
    next(error);
  }
});

// Send one-to-one message
router.post('/one-to-one/:chatId/messages', authenticate, validateMessage, validate, async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const { content } = req.body;
    const userId = req.userId;

    const chat = await OneToOneChat.findById(chatId);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    // Verify user is a participant
    if (!chat.participants.includes(userId)) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Encrypt message
    const encryptionKey = crypto.scryptSync(process.env.JWT_SECRET, 'salt', 32);
    const encryptedContent = encryptMessage(content, encryptionKey);

    chat.addMessage(userId, encryptedContent);
    await chat.save();

    const populatedChat = await OneToOneChat.findById(chatId)
      .populate('messages.senderId', 'firstName lastName');

    const responseMessages = mapAndDecryptMessages(populatedChat.messages);

    res.status(201).json({
      message: 'Message sent successfully',
      chat: {
        _id: populatedChat._id,
        participants: populatedChat.participants,
        messages: responseMessages,
        createdAt: populatedChat.createdAt,
        updatedAt: populatedChat.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get chat messages
router.get('/one-to-one/:chatId/messages', authenticate, async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const userId = req.userId;

    const chat = await OneToOneChat.findById(chatId);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    // Verify user is a participant
    if (!chat.participants.includes(userId)) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const skip = (page - 1) * limit;
    const messagesSlice = chat.messages.slice(-limit * page).slice(0, limit);
    const messages = mapAndDecryptMessages(messagesSlice);

    res.json({
      messages,
      total: chat.messages.length,
      page,
      limit,
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// GROUP CHAT
// ============================================

// Create group chat
router.post('/groups', authenticate, validateGroupChat, validate, async (req, res, next) => {
  try {
    const { name, description, initialMembers } = req.body;
    const userId = req.userId;

    const group = new GroupChat({
      name,
      description,
      createdBy: userId,
    });

    group.addMember(userId, 'admin');

    // Add initial members
    if (initialMembers && Array.isArray(initialMembers)) {
      for (const memberId of initialMembers) {
        group.addMember(memberId, 'member');
      }
    }

    await group.save();

    const populatedGroup = await GroupChat.findById(group._id)
      .populate('createdBy', 'firstName lastName email')
      .populate('members.userId', 'firstName lastName email');

    res.status(201).json({
      message: 'Group created successfully',
      group: populatedGroup,
    });
  } catch (error) {
    next(error);
  }
});

// Get all groups user is member of
router.get('/groups', authenticate, async (req, res, next) => {
  try {
    const userId = req.userId;
    const { page = 1, limit = 20 } = req.query;

    const skip = (page - 1) * limit;

    const groups = await GroupChat.find({ 'members.userId': userId })
      .populate('createdBy', 'firstName lastName')
      .populate('members.userId', 'firstName lastName email')
      .skip(skip)
      .limit(limit)
      .sort({ updatedAt: -1 });

    const total = await GroupChat.countDocuments({ 'members.userId': userId });

    res.json({
      groups,
      total,
      page,
      limit,
    });
  } catch (error) {
    next(error);
  }
});

// Get group details
router.get('/groups/:groupId', authenticate, async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.userId;

    const group = await GroupChat.findById(groupId)
      .populate('createdBy', 'firstName lastName email')
      .populate('members.userId', 'firstName lastName email profileImage');

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Verify user is a member
    if (!group.isMember(userId)) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    res.json(group);
  } catch (error) {
    next(error);
  }
});

// Send group message
router.post('/groups/:groupId/messages', authenticate, validateMessage, validate, async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { content } = req.body;
    const userId = req.userId;

    const group = await GroupChat.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Verify user is a member
    if (!group.isMember(userId)) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    // Check posting permissions
    if (group.settings.allowedToPost === 'admins_only' && !group.isAdmin(userId)) {
      return res.status(403).json({ error: 'Only admins can post in this group' });
    }

    // Encrypt message
    const encryptionKey = crypto.scryptSync(process.env.JWT_SECRET, 'salt', 32);
    const encryptedContent = encryptMessage(content, encryptionKey);

    group.addMessage(userId, encryptedContent);
    await group.save();

    const populatedGroup = await GroupChat.findById(groupId)
      .populate('messages.senderId', 'firstName lastName');

    const responseMessages = mapAndDecryptMessages(populatedGroup.messages);

    res.status(201).json({
      message: 'Message sent successfully',
      group: {
        _id: populatedGroup._id,
        name: populatedGroup.name,
        description: populatedGroup.description,
        createdBy: populatedGroup.createdBy,
        members: populatedGroup.members,
        messages: responseMessages,
        createdAt: populatedGroup.createdAt,
        updatedAt: populatedGroup.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// GLOBAL CHAT (for all students)
// ============================================

// Create a global chat collection for public messages
const globalChatSchema = new mongoose.Schema({
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  senderName: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
    maxlength: 1000,
  },
  image: {
    type: String,
    default: null,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: null,
  },
  isDeleted: {
    type: Boolean,
    default: false,
  },
});

const GlobalChat = mongoose.model('GlobalChat', globalChatSchema);

// Get all messages
router.get('/messages', authenticate, async (req, res, next) => {
  try {
    const messages = await GlobalChat.find()
      .sort({ timestamp: -1 })
      .limit(100)
      .lean();
    
    res.json(messages.reverse());
  } catch (error) {
    next(error);
  }
});

// Send message
router.post('/send', authenticate, async (req, res, next) => {
  try {
    const { message, senderName, senderId } = req.body;
    let imageUrl = null;

    // Allow either message or image, but not both empty
    if ((!message || !message.trim()) && (!req.files || !req.files.image)) {
      return res.status(400).json({ error: 'Please provide a message or upload an image' });
    }

    // Validate message content if message is provided
    if (message && message.trim()) {
      const validation = validateMessageContent(message.trim());
      if (!validation.isValid) {
        return res.status(400).json({ error: validation.error });
      }
    }

    // Handle image upload if provided
    if (req.files && req.files.image) {
      const imageFile = req.files.image;
      try {
        // Convert to base64
        imageUrl = `data:${imageFile.mimetype};base64,${imageFile.data.toString('base64')}`;
      } catch (imgError) {
        console.error('Image processing error:', imgError);
        return res.status(400).json({ error: 'Failed to process image' });
      }
    }

    const newMessage = new GlobalChat({
      senderId,
      senderName,
      message: message && message.trim() ? message.trim() : (imageUrl ? '[Image]' : ''),
      image: imageUrl,
      timestamp: new Date(),
    });

    await newMessage.save();

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: newMessage,
    });
  } catch (error) {
    console.error('Send message error:', error);
    next(error);
  }
});

// Edit message
router.put('/messages/:messageId', authenticate, async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const { message } = req.body;
    const userId = req.userId;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message cannot be empty' });
    }

    // Validate message content
    const validation = validateMessageContent(message.trim());
    if (!validation.isValid) {
      return res.status(400).json({ error: validation.error });
    }

    const chatMessage = await GlobalChat.findById(messageId);
    if (!chatMessage) {
      return res.status(404).json({ error: 'Message not found' });
    }

    // Check if user is the sender
    if (chatMessage.senderId.toString() !== userId) {
      return res.status(403).json({ error: 'You can only edit your own messages' });
    }

    chatMessage.message = message.trim();
    chatMessage.updatedAt = new Date();
    await chatMessage.save();

    res.json({
      success: true,
      message: 'Message updated successfully',
      data: chatMessage,
    });
  } catch (error) {
    next(error);
  }
});

// Delete message
router.delete('/messages/:messageId', authenticate, async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const userId = req.userId;

    const chatMessage = await GlobalChat.findById(messageId);
    if (!chatMessage) {
      return res.status(404).json({ error: 'Message not found' });
    }

    // Check if user is the sender
    if (chatMessage.senderId.toString() !== userId) {
      return res.status(403).json({ error: 'You can only delete your own messages' });
    }

    await GlobalChat.deleteOne({ _id: messageId });

    res.json({
      success: true,
      message: 'Message deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// EXISTING CHAT ROUTES
// ============================================

// Add member to group
router.post('/groups/:groupId/members', authenticate, async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { userId: newMemberId } = req.body;
    const userId = req.userId;

    const group = await GroupChat.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Check permissions
    if (group.settings.allowedToInvite === 'admins_only' && !group.isAdmin(userId)) {
      return res.status(403).json({ error: 'Only admins can add members' });
    }

    // Verify new member exists
    const newMember = await User.findById(newMemberId);
    if (!newMember) {
      return res.status(404).json({ error: 'User not found' });
    }

    group.addMember(newMemberId, 'member');
    await group.save();

    res.json({ message: 'Member added successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
