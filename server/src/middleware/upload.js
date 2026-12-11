import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(here, '../../uploads');
export const uploadDir = UPLOAD_DIR; // old name that some files still import
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Extension allowlist only. The real content check happens in verifyUpload.js
const ALLOWED_EXT = new Set(['.pdf', '.docx', '.pptx', '.txt', '.png', '.jpg', '.jpeg']);

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    // random name on disk: the user's filename never becomes part of a path
    filename: (req, file, cb) =>
      cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }, // 10 MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXT.has(ext)) return cb(null, true);
    cb(Object.assign(new Error('File type not allowed'), { status: 400 }));
  },
});