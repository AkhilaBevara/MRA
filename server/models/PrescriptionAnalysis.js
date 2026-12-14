const mongoose = require('mongoose');

const extractedMedSchema = new mongoose.Schema(
  {
    drugName: { type: String, required: true },
    strength: { type: String, default: '' },
    form: { type: String, default: '' },
    dose: { type: String, default: '' },
    frequency: { type: String, default: '' },
    duration: { type: String, default: '' },
    route: { type: String, default: '' },
    instructions: { type: String, default: '' },
    uncertainFields: { type: [String], default: [] },
  },
  { _id: false }
);

const medExplanationSchema = new mongoose.Schema(
  {
    drugName: { type: String, required: true },
    whyPrescribed: { type: String, default: '' },
    whenToTake: { type: String, default: '' },
    howToTake: { type: String, default: '' },
    commonSideEffects: { type: [String], default: [] },
    seriousWarnings: { type: [String], default: [] },
    foodAlcoholCautions: { type: String, default: '' },
    missedDoseGuidance: { type: String, default: '' },
    storage: { type: String, default: '' },
    openFdaMatched: { type: Boolean, default: false },
  },
  { _id: false }
);

const scheduleSlotSchema = new mongoose.Schema(
  {
    timeOfDay: { type: String, required: true },
    medicines: { type: [String], default: [] },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const prescriptionAnalysisSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    inputType: {
      type: String,
      enum: ['image', 'pdf', 'text'],
      required: true,
    },
    extractedMedicines: [extractedMedSchema],
    explanations: [medExplanationSchema],
    interactions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    dailySchedule: [scheduleSlotSchema],
    questionsForDoctor: { type: [String], default: [] },
    savedByUser: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PrescriptionAnalysis', prescriptionAnalysisSchema);
