const express = require('express');
const {
  listAlerts,
  createAlert,
  toggleAlert,
  deleteAlert,
  listNotifications,
  markRead,
} = require('../controllers/alertController');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', listAlerts);
router.post('/', createAlert);
router.patch('/:id/toggle', toggleAlert);
router.delete('/:id', deleteAlert);

router.get('/notifications', listNotifications);
router.patch('/notifications/:id/read', markRead);

module.exports = router;
