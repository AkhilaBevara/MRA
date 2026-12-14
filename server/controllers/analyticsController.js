const User = require('../models/User');
const SearchHistory = require('../models/SearchHistory');
const UsageLog = require('../models/UsageLog');
const PrescriptionAnalysis = require('../models/PrescriptionAnalysis');

exports.getUserHistory = async (req, res, next) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.type && req.query.type !== 'all') {
      filter.type = req.query.type;
    }

    const history = await SearchHistory.find(filter).sort({ createdAt: -1 }).limit(100);

    const byType = await SearchHistory.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);

    res.json({ success: true, history, byType });
  } catch (err) {
    next(err);
  }
};

exports.deleteHistoryEntry = async (req, res, next) => {
  try {
    await SearchHistory.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ success: true, message: 'History entry deleted' });
  } catch (err) {
    next(err);
  }
};

exports.getAdminAnalytics = async (req, res, next) => {
  try {
    const [usersByRole, searchesPerDay, topDrugs, topTopics, aiUsage, prescriptionCount, apiStats] =
      await Promise.all([
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
        SearchHistory.aggregate([
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 14 },
        ]),
        SearchHistory.aggregate([
          { $match: { type: 'drug' } },
          { $group: { _id: '$query', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ]),
        SearchHistory.aggregate([
          { $match: { type: 'paper' } },
          { $group: { _id: '$query', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ]),
        UsageLog.aggregate([
          { $match: { service: 'claude' } },
          {
            $group: {
              _id: '$action',
              calls: { $sum: 1 },
              tokens: { $sum: '$tokensUsed' },
            },
          },
        ]),
        PrescriptionAnalysis.countDocuments(),
        UsageLog.aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              errors: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } },
              cacheHits: { $sum: { $cond: ['$cacheHit', 1, 0] } },
            },
          },
        ]),
      ]);

    const stats = apiStats[0] || { total: 0, errors: 0, cacheHits: 0 };
    const errorRate = stats.total ? ((stats.errors / stats.total) * 100).toFixed(1) : '0.0';
    const cacheHitRate = stats.total ? ((stats.cacheHits / stats.total) * 100).toFixed(1) : '0.0';

    res.json({
      success: true,
      analytics: {
        usersByRole,
        searchesPerDay,
        topDrugs,
        topTopics,
        aiUsage,
        prescriptionCount,
        apiHealth: {
          totalCalls: stats.total,
          errorRate: Number(errorRate),
          cacheHitRate: Number(cacheHitRate),
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
