const fs = require('fs');
const PrescriptionAnalysis = require('../models/PrescriptionAnalysis');
const SearchHistory = require('../models/SearchHistory');
const { getDrugByNameOrId } = require('../services/openfda');
const {
  extractPrescription,
  explainPrescription,
  analyzeInteractionsWithClaude,
} = require('../services/claude');
const { buildPrescriptionPDF } = require('../utils/pdf');

exports.extract = async (req, res, next) => {
  const filePath = req.file?.path;
  try {
    let result;
    if (req.file) {
      const buffer = fs.readFileSync(filePath);
      result = await extractPrescription({
        fileBuffer: buffer,
        mimeType: req.file.mimetype,
        userId: req.user._id,
      });
    } else if (req.body.text && req.body.text.trim()) {
      result = await extractPrescription({
        rawText: req.body.text.trim(),
        userId: req.user._id,
      });
    } else {
      return res.status(400).json({ success: false, message: 'Upload a file or paste prescription text' });
    }

    res.json({
      success: true,
      inputType: req.file ? (req.file.mimetype === 'application/pdf' ? 'pdf' : 'image') : 'text',
      medicines: result.medicines || [],
    });
  } catch (err) {
    next(err);
  } finally {
    // Privacy: always delete uploaded file after processing
    if (filePath && fs.existsSync(filePath)) {
      fs.unlink(filePath, () => {});
    }
  }
};

exports.analyze = async (req, res, next) => {
  try {
    const { medicines = [], inputType = 'text', save = false } = req.body;
    if (!Array.isArray(medicines) || medicines.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one medicine is required' });
    }

    const fdaDataMap = {};
    const fdaInteractionSnippets = {};
    await Promise.all(
      medicines.map(async (m) => {
        try {
          const label = await getDrugByNameOrId(m.drugName, req.user._id);
          if (label) {
            fdaDataMap[m.drugName] = {
              indications: label.indicationsAndUsage?.slice(0, 600),
              dosage: label.dosageAndAdministration?.slice(0, 600),
              warnings: label.warnings?.slice(0, 600),
              adverseReactions: label.adverseReactions?.slice(0, 500),
              storage: label.storageAndHandling?.slice(0, 300),
            };
            fdaInteractionSnippets[m.drugName] = label.drugInteractions?.slice(0, 1000);
          }
        } catch {
          // Non-fatal
        }
      })
    );

    const explanationData = await explainPrescription({
      medicines,
      fdaDataMap,
      userId: req.user._id,
    });

    const explanations = (explanationData.explanations || []).map((exp) => ({
      ...exp,
      openFdaMatched: Boolean(fdaDataMap[exp.drugName]),
    }));

    let interactions = [];
    if (medicines.length >= 2) {
      const drugNames = medicines.map((m) => m.drugName);
      const interRes = await analyzeInteractionsWithClaude({
        drugs: drugNames,
        fdaSnippets: fdaInteractionSnippets,
        userId: req.user._id,
      }).catch(() => ({ interactions: [] }));
      interactions = (interRes.interactions || []).map((i) => ({
        ...i,
        verdict:
          i.verdict === 'Safe' || i.verdict === 'Risky'
            ? i.verdict
            : ['None', 'Minor'].includes(i.severity)
              ? 'Safe'
              : 'Risky',
        source: 'Groq AI + openFDA',
        aiDerived: true,
      }));
    }

    const analysis = await PrescriptionAnalysis.create({
      user: req.user._id,
      inputType,
      extractedMedicines: medicines,
      explanations,
      interactions,
      dailySchedule: explanationData.dailySchedule || [],
      questionsForDoctor: explanationData.questionsForDoctor || [],
      savedByUser: Boolean(save),
    });

    await SearchHistory.create({
      user: req.user._id,
      type: 'prescription',
      query: medicines.map((m) => m.drugName).join(', '),
      resultCount: medicines.length,
    });

    res.json({ success: true, analysis });
  } catch (err) {
    next(err);
  }
};

exports.listSaved = async (req, res, next) => {
  try {
    const list = await PrescriptionAnalysis.find({ user: req.user._id, savedByUser: true }).sort({
      createdAt: -1,
    });
    res.json({ success: true, analyses: list });
  } catch (err) {
    next(err);
  }
};

exports.downloadPDF = async (req, res, next) => {
  try {
    const analysis = await PrescriptionAnalysis.findOne({ _id: req.params.id, user: req.user._id });
    if (!analysis) return res.status(404).json({ success: false, message: 'Analysis not found' });
    buildPrescriptionPDF(analysis, res);
  } catch (err) {
    next(err);
  }
};
