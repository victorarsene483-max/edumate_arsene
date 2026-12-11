import fs from 'fs/promises';
import path from 'path';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import pool from '../config/database.js';
import { UPLOAD_DIR } from '../middleware/upload.js';

const maxText = 2_000_000; // characters kept per document
const maxChunks = 600;

export function chunkText(text, size = 1000, overlap = 150) {
  const clean = text
    .replace(/\r/g, '') // remove windows line-return characters
    .replace(/[ \t]+/g, ' ') // turns runs of spaces and tabs into a single space
    .replace(/\n{3,}/g, '\n\n') // turns three or more blank lines into one
    .trim(); // remove spaces at the start and end
  const chunks = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + size, clean.length);
    if (end < clean.length) {
      // prefer to cut at a paragraph or sentence boundary
      const slice = clean.slice(start, end);
      const cut = Math.max(slice.lastIndexOf('\n\n'), slice.lastIndexOf('. '), slice.lastIndexOf('\n'));
      if (cut > size * 0.5) end = start + cut + 1;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

const decodeXml = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

async function pdfText(buf) {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

async function docxText(buf) {
  const { value } = await mammoth.extractRawText({ buffer: buf });
  return value;
}

async function pptxText(buf) {
  const zip = await JSZip.loadAsync(buf);
  const slides = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));

  const out = [];
  for (const [i, name] of slides.entries()) {
    const xml = await zip.files[name].async('string');
    if (xml.length > 5_000_000) continue; // guard against zip bombs
    const texts = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1]));
    if (texts.length) out.push(`Slide ${i + 1}: ${texts.join(' ')}`);
  }
  return out.join('\n\n');
}

async function extractByExt(ext, buf) {
  if (ext === '.pdf') return pdfText(buf);
  if (ext === '.docx') return docxText(buf);
  if (ext === '.pptx') return pptxText(buf);
  if (ext === '.txt') return buf.toString('utf8');
  return '';
}

export async function indexDocument(docId, userId) {
  const { rows } = await pool.query(
    'SELECT stored_name FROM documents WHERE id = $1 AND user_id = $2',
    [docId, userId]
  );
  if (!rows[0]) return;

  const stored = rows[0].stored_name;
  const ext = path.extname(stored).toLowerCase();
  const setStatus = (status, note = null) =>
    pool.query('UPDATE documents SET status = $2, status_note = $3 WHERE id = $1', [docId, status, note]);

  if (['.png', '.jpg', '.jpeg'].includes(ext)) {
    await pool.query('DELETE FROM document_chunks WHERE document_id = $1', [docId]);
    return setStatus('unsupported', 'Images have no readable text yet');
  }

  try {
    const buf = await fs.readFile(path.join(UPLOAD_DIR, path.basename(stored)));
    const text = (await extractByExt(ext, buf)).slice(0, maxText);
    const chunks = chunkText(text).slice(0, maxChunks);
    if (!chunks.length) return setStatus('failed', 'No readable text found (scanned file?)');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM document_chunks WHERE document_id = $1', [docId]);
      await client.query(
        `INSERT INTO document_chunks (document_id, user_id, chunk_index, content)
         SELECT $1, $2, t.i - 1, t.c
         FROM unnest($3::text[]) WITH ORDINALITY AS t(c, i)`,
        [docId, userId, chunks]
      );
      await client.query(
        "UPDATE documents SET status = 'ready', status_note = NULL WHERE id = $1",
        [docId]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Indexing failed for document', docId, err);
    await setStatus('failed', 'Could not read this file');
  }
}