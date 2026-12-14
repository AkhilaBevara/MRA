const InteractionCheck = require('../models/InteractionCheck');
const SearchHistory = require('../models/SearchHistory');
const { getDrugByNameOrId } = require('../services/openfda');
const { analyzeInteractionsWithClaude } = require('../services/claude');

function normalizeVerdict(verdict, severity) {
  if (verdict === 'Safe' || verdict === 'Risky') return verdict;
  if (severity === 'None' || severity === 'Minor') return 'Safe';
  return 'Risky';
}

exports.checkInteractions = async (req, res, next) => {
  try {
    const drugs = (req.body.drugs || []).map((d) => String(d).trim()).filter(Boolean);
    if (drugs.length < 2 || drugs.length > 10) {
      return res.status(400).json({ success: false, message: 'Provide between 2 and 10 drugs' });
    }

    const fdaSnippets = {};
    await Promise.all(
      drugs.map(async (drug) => {
        try {
          const label = await getDrugByNameOrId(drug, req.user._id);
          fdaSnippets[drug] = label?.drugInteractions?.slice(0, 1500) || 'No openFDA label found';
        } catch {
          fdaSnippets[drug] = 'openFDA lookup failed';
        }
      })
    );

    const aiResult = await analyzeInteractionsWithClaude({
      drugs,
      fdaSnippets,
      userId: req.user._id,
    });

    const interactions = (aiResult.interactions || []).map((item) => {
      const verdict = normalizeVerdict(item.verdict, item.severity);
      return {
        ...item,
        verdict,
        source: 'openFDA label + Groq AI',
        aiDerived: true,
      };
    });

    const hasRisk = interactions.some((i) => i.verdict === 'Risky');
    const overallVerdict =
      aiResult.overallVerdict === 'Safe' && !hasRisk ? 'Safe' : hasRisk ? 'Risky' : aiResult.overallVerdict || 'Risky';

    const record = await InteractionCheck.create({
      user: req.user._id,
      drugs,
      overallVerdict,
      interactions,
      summary: aiResult.summary || '',
    });

    await SearchHistory.create({
      user: req.user._id,
      type: 'interaction',
      query: drugs.join(' + '),
      resultCount: interactions.length,
    });

    res.json({ success: true, check: record });
  } catch (err) {
    next(err);
  }
};

exports.getHistory = async (req, res, next) => {
  try {
    const history = await InteractionCheck.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ success: true, history });
  } catch (err) {
    next(err);
  }
};
