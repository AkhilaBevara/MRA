const mongoose = require('mongoose');

const interactionPairSchema = new mongoose.Schema(
  {
    drugA: { type: String, required: true },
    drugB: { type: String, required: true },
    severity: {
      type: String,
      enum: ['Major', 'Moderate', 'Minor', 'None', 'Unknown'],
      default: 'Unknown',
    },
    verdict: {
      type: String,
      enum: ['Safe', 'Risky'],
      default: 'Risky',
    },
    explanation: { type: String, required: true },
    mechanism: { type: String, default: '' },
    management: { type: String, default: '' },
    source: { type: String, default: 'openFDA + Groq AI' },
    aiDerived: { type: Boolean, default: true },
  },
  { _id: false }
);

const interactionCheckSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    drugs: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => arr.length >= 2 && arr.length <= 10,
        message: 'Between 2 and 10 drugs are required',
      },
    },
    overallVerdict: {
      type: String,
      enum: ['Safe', 'Risky'],
      default: 'Risky',
    },
    interactions: [interactionPairSchema],
    summary: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InteractionCheck', interactionCheckSchema);
