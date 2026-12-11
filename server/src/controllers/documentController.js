import fs from "fs/promises";
import path from "path";
import pool from "../config/database.js";
import { uploadDir } from "../middleware/upload.js";
import { indexDocument } from '../services/documentIndexer.js';

const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error(err);
    res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : "Server error" });
  }
};

const toId = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw httpError(400, "Invalid id");
  return n;
};

const filePathOf = (storedName) =>
  path.join(uploadDir, path.basename(storedName));
const COLUMNS = `id, unit_id AS "unitId", title, original_name AS "originalName",
                 mime_type AS "mimeType", size_bytes AS "sizeBytes", created_at AS "createdAt",
                 status, status_note AS "statusNote"`;

const uploadDocument = handle(async (req, res) => {
  if (!req.file) throw httpError(400, "No file uploaded");

  try {
    const unitId = req.body.unitId ? toId(req.body.unitId) : null;
    if (unitId) {
      const { rowCount } = await pool.query(
        "SELECT 1 FROM units WHERE id = $1 AND user_id = $2",
        [unitId, req.userId]
      );
      if (!rowCount) throw httpError(404, "Unit not found");
    }

    // multer decodes non-ASCII filenames as latin1, so fix that
    const originalName = Buffer.from(req.file.originalname, "latin1").toString("utf8");
    const title = (req.body.title || "").trim().slice(0, 200) || originalName;

    const { rows } = await pool.query(
      `INSERT INTO documents (user_id, unit_id, title, original_name, stored_name, mime_type, size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUMNS}`,
      [req.userId, unitId, title, originalName, req.file.filename, req.file.mimetype, req.file.size]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    await fs.unlink(req.file.path).catch(() => {}); // don't leave an orphan file behind
    throw err;
  }
});

const listDocuments = handle(async (req, res) => {
  const params = [req.userId];
  let where = "user_id = $1";
  if (req.query.unitId) {
    params.push(toId(req.query.unitId));
    where += " AND unit_id = $2";
  }
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM documents WHERE ${where} ORDER BY created_at DESC`,
    params
  );
  res.json(rows);
});

const downloadDocument = handle(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT stored_name, original_name FROM documents WHERE id = $1 AND user_id = $2",
    [toId(req.params.id), req.userId]
  );
  if (!rows[0]) throw httpError(404, "Document not found");

  res.download(filePathOf(rows[0].stored_name), rows[0].original_name, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: "File is missing on the server" });
    }
  });
});

const deleteDocument = handle(async (req, res) => {
  const { rows } = await pool.query(
    "DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING stored_name",
    [toId(req.params.id), req.userId]
  );
  if (!rows[0]) throw httpError(404, "Document not found");

  await fs.unlink(filePathOf(rows[0].stored_name)).catch(() => {}); // already gone is fine
  res.status(204).end();
});
export const reindexDocument = handle(async (req, res) => {
  const id = toId(req.params.id);
  const { rowCount } = await pool.query(
    "UPDATE documents SET status = 'pending', status_note = NULL WHERE id = $1 AND user_id = $2",
    [id, req.userId]
  );
  if (!rowCount) throw httpError(404, 'Document not found');
  indexDocument(id, req.userId).catch(console.error);
  res.status(202).json({ ok: true });
});

export { listDocuments, uploadDocument, downloadDocument, deleteDocument };