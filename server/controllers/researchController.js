const { searchPubMed } = require('../services/pubmed');
const { searchTrials } = require('../services/clinicalTrials');
const { searchDiseases } = require('../services/medlineplus');
const { formatCitations } = require('../utils/citations');
const { buildCitationsPDF } = require('../utils/pdf');
const SearchHistory = require('../models/SearchHistory');

exports.searchPapers = async (req, res, next) => {
  try {
    const { q, articleType, dateFrom, dateTo, sort, page = 1, limit = 10 } = req.query;
    if (!q || !q.trim()) {
      return res.status(400).json({ success: false, message: 'Search query is required' });
    }

    const result = await searchPubMed(
      { query: q, articleType, dateFrom, dateTo, sort, page: Number(page), limit: Number(limit) },
      req.user._id
    );

    await SearchHistory.create({
      user: req.user._id,
      type: 'paper',
      query: q.trim(),
      filters: { articleType, dateFrom, dateTo, sort },
      resultCount: result.total,
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

exports.searchClinicalTrials = async (req, res, next) => {
  try {
    const { condition, drug, status, phase, location, page = 1, limit = 10 } = req.query;
    if (!condition && !drug && !location) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least a condition, drug, or location',
      });
    }

    const result = await searchTrials(
      { condition, drug, status, phase, location, page: Number(page), limit: Number(limit) },
      req.user._id
    );

    await SearchHistory.create({
      user: req.user._id,
      type: 'trial',
      query: [condition, drug, location].filter(Boolean).join(' / '),
      filters: { status, phase },
      resultCount: result.total,
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

exports.searchDiseasesInfo = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) {
      return res.status(400).json({ success: false, message: 'Condition query is required' });
    }

    const topics = await searchDiseases(q, req.user._id);

    await SearchHistory.create({
      user: req.user._id,
      type: 'disease',
      query: q.trim(),
      resultCount: topics.length,
    });

    res.json({ success: true, topics });
  } catch (err) {
    next(err);
  }
};

exports.exportCitations = (req, res, next) => {
  try {
    const { papers = [], format = 'apa', download = 'text' } = req.body;
    if (!Array.isArray(papers) || papers.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one paper' });
    }

    const formatted = formatCitations(papers, format);

    if (download === 'pdf') {
      return buildCitationsPDF(formatted, format, res);
    }

    if (download === 'file') {
      const ext = format.toLowerCase() === 'bibtex' ? 'bib' : 'txt';
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="citations_${format}.${ext}"`);
      return res.send(formatted);
    }

    res.json({ success: true, formatted });
  } catch (err) {
    next(err);
  }
};
