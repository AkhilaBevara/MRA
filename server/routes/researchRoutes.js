const express = require('express');
const {
  searchPapers,
  searchClinicalTrials,
  searchDiseasesInfo,
  exportCitations,
} = require('../controllers/researchController');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/papers', searchPapers);
router.get('/trials', searchClinicalTrials);
router.get('/diseases', searchDiseasesInfo);
router.post('/citations', exportCitations);

module.exports = router;
