import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import {
  listConversations,
  getMessages,
  sendMessage,
  deleteConversation,
} from '../controllers/chatController.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/conversations', listConversations);
router.get('/conversations/:id/messages', getMessages);
router.delete('/conversations/:id', deleteConversation);
router.post('/messages', sendMessage);

export default router;