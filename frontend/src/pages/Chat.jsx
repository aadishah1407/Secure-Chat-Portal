import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import { validateMessage } from '../utils/messageFilter';

// Emoji picker component
const EmojiPicker = ({ onEmojiSelect, onClose }) => {
  const emojis = ['😀', '😂', '😍', '🥰', '😎', '🔥', '👍', '❤️', '💯', '🎉', '✨', '😢', '😡', '🤔', '👌', '💪'];
  const pickerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={pickerRef}
      className="absolute bottom-full right-0 bg-white rounded-lg shadow-lg p-3 mb-2 grid grid-cols-8 gap-2 w-48"
    >
      {emojis.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => {
            onEmojiSelect(emoji);
            onClose();
          }}
          className="text-xl hover:bg-gray-100 p-1 rounded transition"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
};

export default function Chat() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [messageImage, setMessageImage] = useState(null);
  const [messageImagePreview, setMessageImagePreview] = useState(null);
  const messagesEndRef = useRef(null);
  const imageInputRef = useRef(null);

  useEffect(() => {
    fetchMessages();
    fetchUsers();
    // Poll for new messages every 2 seconds
    const interval = setInterval(fetchMessages, 2000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchMessages = async () => {
    try {
      const res = await apiClient.get('/chat/messages');
      if (res.data && Array.isArray(res.data)) {
        setMessages(res.data);
      }
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await apiClient.get('/users/list');
      if (res.data && Array.isArray(res.data)) {
        setUsers(res.data);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() && !messageImage) {
      toast.error('Please type a message or select an image');
      return;
    }

    // Validate message content
    if (newMessage.trim()) {
      const validation = validateMessage(newMessage.trim());
      if (!validation.isValid) {
        toast.error(validation.error);
        return;
      }
    }

    setLoading(true);
    try {
      const formData = new FormData();
      // Message is optional if image is provided, otherwise required
      if (newMessage.trim()) {
        formData.append('message', newMessage.trim());
      } else {
        formData.append('message', '[Image]'); // Placeholder for image-only messages
      }
      formData.append('senderName', `${user.firstName} ${user.lastName}`);
      formData.append('senderId', user._id);
      if (messageImage) {
        formData.append('image', messageImage);
      }

      const response = await apiClient.post('/chat/send', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      if (response.data.success) {
        setNewMessage('');
        setMessageImage(null);
        setMessageImagePreview(null);
        if (imageInputRef.current) {
          imageInputRef.current.value = '';
        }
        await fetchMessages();
        toast.success('Message sent!');
      }
    } catch (error) {
      console.error('Send error:', error);
      toast.error(error.response?.data?.error || 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB');
        return;
      }
      setMessageImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setMessageImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEmojiSelect = (emoji) => {
    setNewMessage((prev) => prev + emoji);
  };

  const handleEditMessage = async (messageId, newText) => {
    if (!newText.trim()) {
      toast.error('Message cannot be empty');
      return;
    }

    try {
      await apiClient.put(`/chat/messages/${messageId}`, { message: newText.trim() });
      setEditingMessageId(null);
      setEditingText('');
      await fetchMessages();
      toast.success('Message updated!');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to edit message');
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (window.confirm('Are you sure you want to delete this message?')) {
      try {
        await apiClient.delete(`/chat/messages/${messageId}`);
        await fetchMessages();
        toast.success('Message deleted!');
      } catch (error) {
        toast.error(error.response?.data?.error || 'Failed to delete message');
      }
    }
  };

  const getUserAvatar = (sender) => {
    return sender.charAt(0).toUpperCase();
  };

  const getAvatarColor = (index) => {
    const colors = [
      'bg-blue-500',
      'bg-red-500',
      'bg-green-500',
      'bg-purple-500',
      'bg-yellow-500',
      'bg-pink-500',
      'bg-indigo-500',
      'bg-cyan-500',
    ];
    return colors[index % colors.length];
  };

  return (
    <div className="h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 shadow-lg px-6 py-5 border-b border-blue-900 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">💬 Campus Chat</h1>
          <p className="text-sm text-blue-100">Connect with your classmates</p>
        </div>
        <button
          onClick={() => navigate('/dashboard')}
          className="bg-white hover:bg-blue-50 text-blue-600 font-semibold px-4 py-2 rounded-lg transition flex items-center gap-2"
        >
          🏠 Home
        </button>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-8 space-y-6 bg-white">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-gray-500">
              <p className="text-2xl font-semibold mb-2">💭 No messages yet</p>
              <p className="text-base">Start the conversation!</p>
            </div>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isCurrentUser = msg.senderId === user._id;
            const isEditing = editingMessageId === msg._id;
            const senderInitials = msg.senderName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase();
            
            // Find sender user to get profile image
            // Check if it's current user first, then check users list
            let senderImage = null;
            if (isCurrentUser) {
              senderImage = user?.profileImage;
            } else {
              const senderUser = users.find(u => u._id === msg.senderId);
              senderImage = senderUser?.profileImage;
            }

            return (
              <div key={msg._id} className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'} mb-6 group`}>
                <div
                  className={`flex ${
                    isCurrentUser ? 'flex-row-reverse' : 'flex-row'
                  } items-end gap-4 max-w-2xl`}
                >
                  {/* Avatar */}
                  <div className="flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-bold shadow-md overflow-hidden">
                    {senderImage ? (
                      <img
                        src={senderImage}
                        alt={msg.senderName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className={`w-full h-full flex items-center justify-center ${getAvatarColor(index)}`}>
                        {senderInitials}
                      </div>
                    )}
                  </div>

                  <div className={`flex flex-col ${isCurrentUser ? 'items-end' : 'items-start'}`}>
                    {/* Message Bubble */}
                    <div
                      className={`px-6 py-3 rounded-2xl max-w-xl shadow-md ${
                        isCurrentUser
                          ? 'bg-blue-500 text-white rounded-br-none'
                          : 'bg-gray-200 text-gray-900 rounded-bl-none border border-gray-300'
                      }`}
                    >
                      {!isCurrentUser && (
                        <p className="text-sm font-bold text-blue-700 mb-1">
                          {msg.senderName}
                        </p>
                      )}

                      {isEditing ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="bg-white text-gray-900 px-3 py-1 rounded border border-gray-400 flex-1"
                            autoFocus
                          />
                          <button
                            onClick={() => handleEditMessage(msg._id, editingText)}
                            className="bg-green-500 text-white px-2 py-1 rounded text-sm font-bold hover:bg-green-600"
                          >
                            ✓
                          </button>
                          <button
                            onClick={() => {
                              setEditingMessageId(null);
                              setEditingText('');
                            }}
                            className="bg-red-500 text-white px-2 py-1 rounded text-sm font-bold hover:bg-red-600"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <>
                          {msg.image && (
                            <img
                              src={msg.image}
                              alt="Message image"
                              className="max-w-xs rounded-lg mb-2 cursor-pointer hover:opacity-80"
                              onClick={() => window.open(msg.image, '_blank')}
                            />
                          )}
                          <p className="text-base break-words">{msg.message}</p>
                        </>
                      )}

                      <p
                        className={`text-xs mt-2 ${
                          isCurrentUser ? 'text-blue-100' : 'text-gray-600'
                        }`}
                      >
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {msg.updatedAt && msg.updatedAt !== msg.timestamp && ' (edited)'}
                      </p>
                    </div>

                    {/* Edit/Delete Buttons for Current User */}
                    {isCurrentUser && !isEditing && (
                      <div className="mt-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => {
                            setEditingMessageId(msg._id);
                            setEditingText(msg.message);
                          }}
                          className="bg-blue-500 hover:bg-blue-600 text-white text-xs px-3 py-1 rounded font-bold transition"
                        >
                          ✏️ Edit
                        </button>
                        <button
                          onClick={() => handleDeleteMessage(msg._id)}
                          className="bg-red-500 hover:bg-red-600 text-white text-xs px-3 py-1 rounded font-bold transition"
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 border-t border-blue-900 px-8 py-6 shadow-2xl">
        {/* Image Preview */}
        {messageImagePreview && (
          <div className="mb-4 relative">
            <img
              src={messageImagePreview}
              alt="Preview"
              className="max-h-32 rounded-lg border-2 border-blue-400"
            />
            <button
              onClick={() => {
                setMessageImage(null);
                setMessageImagePreview(null);
              }}
              className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-sm font-bold"
            >
              ✕
            </button>
          </div>
        )}

        <form onSubmit={handleSendMessage} className="flex gap-3">
          {/* Image Upload Button */}
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="bg-green-500 hover:bg-green-600 text-white px-4 py-4 rounded-full font-semibold transition flex items-center justify-center text-lg shadow-lg"
            title="Upload image"
          >
            📸
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            className="hidden"
          />

          {/* Emoji Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-4 rounded-full font-semibold transition flex items-center justify-center text-lg shadow-lg"
              title="Add emoji"
            >
              😀
            </button>
            {showEmojiPicker && (
              <EmojiPicker
                onEmojiSelect={handleEmojiSelect}
                onClose={() => setShowEmojiPicker(false)}
              />
            )}
          </div>

          {/* Message Input */}
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message here..."
            disabled={loading}
            className="flex-1 px-6 py-4 border-2 border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition text-lg"
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={loading || (!newMessage.trim() && !messageImage)}
            className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white px-8 py-4 rounded-full font-semibold transition flex items-center gap-2 text-lg shadow-lg"
          >
            {loading ? '⏳' : '📤'} Send
          </button>
        </form>
      </div>
    </div>
  );
}
