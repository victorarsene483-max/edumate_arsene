const RETRY_STATUSES = [429, 500, 503];
const MAX_ATTEMPTS_PER_MODEL = 3;
const REQUEST_TIMEOUT_MS = 25000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const httpError = (status, message) => Object.assign(new Error(message), { status });

function parseReply(data) {
  const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim());
  } catch {
    throw httpError(502, "The assistant's reply couldn't be read. Please try again.");
  }
}

function sendRequest(model, system, userText) {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: userText }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    }
  );
}

export async function askGeminiJson(system, userText) {
  const primary = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const fallback = process.env.GEMINI_FALLBACK_MODEL || primary;
  const models = [...new Set([primary, fallback])];

  let lastStatus = 0;

  for (const model of models) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_MODEL; attempt++) {
      if (attempt > 0) await sleep(800 * 2 ** (attempt - 1) + Math.random() * 300);

      let res;
      try {
        res = await sendRequest(model, system, userText);
      } catch (err) {
        lastStatus = 504;
        console.error('Gemini request error', model, err.message);
        break;
      }

      if (res.ok) return parseReply(await res.json());

      lastStatus = res.status;
      console.error('Gemini', res.status, model, await res.text());
      if (!RETRY_STATUSES.includes(res.status)) break;
    }
  }

  const busy = [429, 503, 504].includes(lastStatus);
  throw httpError(
    busy ? 503 : 502,
    busy ? 'The assistant is busy right now. Please try again in a moment.' : 'AI request failed'
  );
}