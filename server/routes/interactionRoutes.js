const express = require('express');
const { checkInteractions, getHistory } = require('../controllers/interactionController');
const { protect } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.use(protect);

router.post('/check', aiLimiter, checkInteractions);
router.get('/history', getHistory);

module.exports = router;
