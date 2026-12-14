const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'New Research Chat',
      trim: true,
      maxlength: 120,
    },
    attachedContext: {
      type: {
        type: String,
        enum: ['drug', 'paper', 'trial', 'disease', null],
        default: null,
      },
      label: { type: String, default: '' },
      data: { type: mongoose.Schema.Types.Mixed, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Conversation', conversationSchema);
