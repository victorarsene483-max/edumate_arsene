import pool from '../config/database.js';

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const stripExt = (name) => name.replace(/\.[a-z0-9]{2,5}$/i, '');
const OVERVIEW = /summar|overview|outline|notes|document|file|slides|pdf|lecture|chapter|revis|quiz|flashcard|past paper/i;

const MAX_DOCS = 3;
const CHUNK_BUDGET = 20; // about 20,000 characters of context

// Takes chunks spread evenly across each document, so a summary covers the whole file
async function wholeDocuments(docs) {
  const perDoc = Math.max(4, Math.floor(CHUNK_BUDGET / docs.length));
  const out = [];
  for (const d of docs) {
    const { rows } = await pool.query(
      'SELECT content FROM document_chunks WHERE document_id = $1 ORDER BY chunk_index',
      [d.id]
    );
    const step = rows.length > perDoc ? rows.length / perDoc : 1;
    for (let i = 0; i < Math.min(rows.length, perDoc); i++) {
      out.push({ documentId: d.id, title: d.title, content: rows[Math.floor(i * step)].content });
    }
  }
  return out;
}

// Best-matching chunks for the words in the question (optionally only inside some documents)
async function keywordChunks(userId, question, limit, docIds = null) {
  const words = [...new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g) || [])].slice(0, 12);
  if (!words.length) return [];

  const { rows } = await pool.query(
    `SELECT c.content, c.document_id AS "documentId", d.title,
            ts_rank_cd(c.tsv, q.query) AS rank
     FROM document_chunks c
     JOIN documents d ON d.id = c.document_id
     CROSS JOIN (SELECT to_tsquery('english', $2) AS query) q
     WHERE c.user_id = $1 AND c.tsv @@ q.query
       AND ($4::int[] IS NULL OR c.document_id = ANY($4::int[]))
     ORDER BY rank DESC
     LIMIT $3`,
    [userId, words.join(' | '), limit, docIds]
  );
  return rows;
}

export async function searchChunks(userId, question, limit = 5) {
  const { rows: docs } = await pool.query(
    `SELECT d.id, d.title, u.code
     FROM documents d
     LEFT JOIN units u ON u.id = d.unit_id
     WHERE d.user_id = $1 AND d.status = 'ready'
     ORDER BY d.created_at DESC`,
    [userId]
  );
  if (!docs.length) return [];

  const q = norm(question);

  // 1. Documents the student named, by unit code ("COSC 340") or by file name
  const named = docs
    .filter((d) => {
      const title = norm(stripExt(d.title));
      return (d.code && q.includes(norm(d.code))) || (title.length >= 4 && q.includes(title));
    })
    .slice(0, MAX_DOCS);

  if (named.length) {
    if (!OVERVIEW.test(question)) {
      const hits = await keywordChunks(userId, question, limit, named.map((d) => d.id));
      if (hits.length) return hits;
    }
    return wholeDocuments(named);
  }

  // 2. Keyword match across everything
  const hits = await keywordChunks(userId, question, limit);
  if (hits.length) return hits;

  // 3. "Summarise my notes" with no name: use the most recent document
  if (OVERVIEW.test(question)) return wholeDocuments(docs.slice(0, 1));
  return [];
}