const express = require('express');
const {
  getUserHistory,
  deleteHistoryEntry,
  getAdminAnalytics,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

const router = express.Router();
router.use(protect);

router.get('/history', getUserHistory);
router.delete('/history/:id', deleteHistoryEntry);
router.get('/admin', requireRole('admin'), getAdminAnalytics);

module.exports = router;
