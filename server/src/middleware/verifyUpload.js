import fs from 'fs/promises';
import path from 'path';

const starts = (buf, sig) => sig.every((byte, i) => buf[i] === byte);

const jpeg = { mime: 'image/jpeg', check: (b) => starts(b, [0xff, 0xd8, 0xff]) };

// Office files are ZIP archives that contain specific internal parts
const zipWith = (folder) => (b) =>
  starts(b, [0x50, 0x4b, 0x03, 0x04]) && b.includes('[Content_Types].xml') && b.includes(folder);

const isPlainText = (b) => {
  if (b.includes(0)) return false; // binary content
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(b);
    return true;
  } catch {
    return false;
  }
};

const KINDS = {
  '.pdf': { mime: 'application/pdf', check: (b) => starts(b, [0x25, 0x50, 0x44, 0x46, 0x2d]) },
  '.png': { mime: 'image/png', check: (b) => starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  '.jpg': jpeg,
  '.jpeg': jpeg,
  '.docx': {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    check: zipWith('word/'),
  },
  '.pptx': {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    check: zipWith('ppt/'),
  },
  '.txt': { mime: 'text/plain', check: isPlainText },
};

// Runs after multer: the file is on disk, so check its real content
export async function verifyUpload(req, res, next) {
  if (!req.file) return next();
  try {
    const ext = path.extname(req.file.originalname).toLowerCase();
    const kind = KINDS[ext];
    const buf = await fs.readFile(req.file.path); // max 10 MB (see upload.js)

    if (!kind || !buf.length || !kind.check(buf)) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ error: "This file's content doesn't match its type, so it was rejected." });
    }
    req.file.verifiedMime = kind.mime;
    next();
  } catch (err) {
    await fs.unlink(req.file.path).catch(() => {});
    next(err);
  }
}