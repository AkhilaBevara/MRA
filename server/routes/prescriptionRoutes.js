const express = require('express');
const { extract, analyze, listSaved, downloadPDF } = require('../controllers/prescriptionController');
const { protect } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { aiLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.use(protect);

router.post('/extract', aiLimiter, upload.single('file'), extract);
router.post('/analyze', aiLimiter, analyze);
router.get('/saved', listSaved);
router.get('/:id/pdf', downloadPDF);

module.exports = router;
