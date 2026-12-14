const express = require('express');
const {
  listConversations,
  createConversation,
  renameConversation,
  deleteConversation,
  getMessages,
  sendMessageStream,
} = require('../controllers/chatController');
const { protect } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.use(protect);

router.get('/', listConversations);
router.post('/', createConversation);
router.patch('/:id', renameConversation);
router.delete('/:id', deleteConversation);
router.get('/:id/messages', getMessages);
router.post('/:id/messages', aiLimiter, sendMessageStream);

module.exports = router;
