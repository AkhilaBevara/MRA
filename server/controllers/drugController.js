const { autocompleteDrugs } = require('../services/rxnorm');
const { searchDrugLabels, getDrugByNameOrId } = require('../services/openfda');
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

    const drugs = await searchDrugLabels(q, 10, req.user._id);

    await SearchHistory.create({
      user: req.user._id,
      type: 'drug',
      query: q.trim(),
      resultCount: drugs.length,
    });

    res.json({ success: true, drugs });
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
