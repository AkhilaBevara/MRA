const { autocompleteDrugs } = require('../services/rxnorm');
const { searchDrugLabels, getDrugByNameOrId } = require('../services/openfda');
const { researchDrugWithGroq } = require('../services/claude');
const SearchHistory = require('../models/SearchHistory');

exports.autocomplete = async (req, res, next) => {
  try {
    const q = req.query.q || '';
    if (q.trim().length < 2) return res.json({ success: true, suggestions: [] });
    const suggestions = await autocompleteDrugs(q, req.user._id);
    res.json({ success: true, suggestions });
  } catch (err) {
    next(err);
  }
};

exports.searchDrugs = async (req, res, next) => {
  try {
    const q = req.query.q || '';
    if (!q.trim()) return res.status(400).json({ success: false, message: 'Query is required' });

    const [fdaSettled, aiSettled] = await Promise.allSettled([
      searchDrugLabels(q, 10, req.user._id),
      researchDrugWithGroq({ drugName: q, userId: req.user._id }),
    ]);

    const fdaDrugs = fdaSettled.status === 'fulfilled' ? fdaSettled.value : [];
    const aiSummary = aiSettled.status === 'fulfilled' ? aiSettled.value : null;

    const drugs = aiSummary ? [aiSummary, ...fdaDrugs] : fdaDrugs;

    if (drugs.length === 0 && aiSettled.status === 'rejected') {
      throw aiSettled.reason;
    }

    await SearchHistory.create({
      user: req.user._id,
      type: 'drug',
      query: q.trim(),
      resultCount: drugs.length,
    });

    res.json({ success: true, drugs, aiSummary });
  } catch (err) {
    next(err);
  }
};

exports.getDrugDetail = async (req, res, next) => {
  try {
    const drug = await getDrugByNameOrId(req.params.name, req.user._id);
    if (!drug) {
      return res.status(404).json({ success: false, message: 'Drug label not found in openFDA' });
    }
    const related = await autocompleteDrugs(drug.genericNames?.[0] || req.params.name, req.user._id).catch(() => []);
    res.json({ success: true, drug, related: related.slice(0, 5) });
  } catch (err) {
    next(err);
  }
};
