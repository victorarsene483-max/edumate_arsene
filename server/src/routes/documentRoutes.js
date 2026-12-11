import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import { upload } from '../middleware/upload.js';
import { verifyUpload } from '../middleware/verifyUpload.js';
import {
  listDocuments,
  uploadDocument,
  downloadDocument,
  deleteDocument,
  reindexDocument,
} from '../controllers/documentController.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/', listDocuments);
router.post('/', upload.single('file'), verifyUpload, uploadDocument);
router.get('/:id/download', downloadDocument);
router.post('/:id/reindex', reindexDocument);
router.delete('/:id', deleteDocument);

export default router;