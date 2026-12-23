import express from "express";
import cors from "cors";
import pool from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import semesterRoutes from "./routes/semesterRoutes.js";
import unitRoutes from "./routes/unitRoutes.js";
import assignmentRoutes from "./routes/assignmentRoutes.js";
import timetableRoutes from "./routes/timetableRoutes.js";
import studySessionRoutes from "./routes/studySessionRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import googleAuthRoutes from "./routes/googleAuthRoutes.js";
const app = express();

app.use(cors({ origin: new URL(process.env.CLIENT_ORIGIN).origin }));
app.use(express.json());

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch (err) {
    console.error("Health check failed:", err.message);
    res.status(503).json({ status: "error" });
  }
});

app.get("/api/debug/gemini", async (req, res) => {
  const key = process.env.GEMINI_API_KEY || "";
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const info = {
    keyLength: key.length,
    keyHasQuotes: /^["']|["']$/.test(key),
    keyHasWhitespace: /\s/.test(key),
    model,
    fallback: process.env.GEMINI_FALLBACK_MODEL || null,
  };
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say hi" }] }] }),
      }
    );
    const body = await r.json().catch(() => null);
    res.json({ ...info, status: r.status, message: body?.error?.message || "ok" });
  } catch (err) {
    res.status(500).json({ ...info, error: err.message });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/semesters", semesterRoutes);
app.use("/api/units", unitRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/timetable", timetableRoutes);
app.use("/api/study-sessions", studySessionRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/documents", documentRoutes);

app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: "File too large (max 10 MB)" });
  if (err.name === "MulterError") return res.status(400).json({ error: err.message });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Server error" });
});
app.use("/api/auth/google", googleAuthRoutes);
app.use(cors({ origin: new URL(process.env.CLIENT_ORIGIN).origin }));

export default app;
