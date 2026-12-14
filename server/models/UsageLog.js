const mongoose = require('mongoose');

const usageLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
    },
    service: {
      type: String,
      default: 'internal',
    },
    cacheHit: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['success', 'error'],
      default: 'success',
    },
    errorMessage: {
      type: String,
      default: '',
    },
    tokensUsed: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

usageLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('UsageLog', usageLogSchema);
