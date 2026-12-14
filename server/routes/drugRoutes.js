const express = require('express');
const { autocomplete, searchDrugs, getDrugDetail } = require('../controllers/drugController');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/autocomplete', autocomplete);
router.get('/search', searchDrugs);
router.get('/:name', getDrugDetail);

module.exports = router;
