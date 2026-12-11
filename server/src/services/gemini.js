const RETRY_STATUSES = [429, 500, 503];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const httpError = (status, message) => Object.assign(new Error(message), { status });

export async function askGeminiJson(system, userText) {
  const primary = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const models = [primary, process.env.GEMINI_FALLBACK_MODEL || primary];

  let lastStatus;
  for (let i = 0; i < models.length; i++) {
    if (i > 0) await sleep(1000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${models[i]}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': process.env.GEMINI_API_KEY,
        },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: userText }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
      }
    );

    if (res.ok) {
      const data = await res.json();
      const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
      try {
        return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim());
      } catch {
        throw httpError(502, "The assistant's reply couldn't be read. Please try again.");
      }
    }

    lastStatus = res.status;
    console.error('Gemini', res.status, models[i], await res.text());
    if (!RETRY_STATUSES.includes(lastStatus)) break;
  }

  const busy = lastStatus === 503 || lastStatus === 429;
  throw httpError(
    busy ? 503 : 502,
    busy ? 'The assistant is busy right now. Please try again in a moment.' : 'AI request failed'
  );
}