import { useState, useRef, useEffect } from "react";
import {
  Sparkles, Send, Compass, BookOpen, HelpCircle, MessageSquarePlus,
  Mic, Square, Volume2, VolumeX, Headphones,
} from "lucide-react";
import { useDashboard } from "./DashboardContext";
import { useVoice } from "./useVoice";
import "./AIAssistant.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const TOKEN_KEY = "token";
const BRIEFING_KEY = "edumate_briefing";
const VOICE_KEY = "edumate_voice";

const quickActions = [
  { icon: HelpCircle, label: "Explain a concept", prompt: "Can you help me understand a concept I'm stuck on?" },
  { icon: BookOpen, label: "Help with assignment", prompt: "Can you help me get started on an upcoming assignment?" },
  { icon: Compass, label: "Study tips & resources", prompt: "Any study tips for managing my current workload?" },
];

function getDaysUntil(dueDate) {
  if (!dueDate) return -1;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return -1;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return Math.round((due - today) / (1000 * 60 * 60 * 24));
}

function buildContext(units = [], assignments = []) {
  const upcoming = assignments
    .filter((a) => !a.completed)
    .map((a) => ({ ...a, daysLeft: getDaysUntil(a.dueDate) }))
    .filter((a) => a.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 5);

  const unitLines = units.map((u) => `- ${u.code}: ${u.name} (${u.progress}% complete)`).join("\n");
  const assignmentLines = upcoming
    .map((a) => `- ${a.title} (${a.unitCode}) — due in ${a.daysLeft} day(s)`)
    .join("\n");

  return `Units:\n${unitLines || "none yet"}\n\nUpcoming assignments:\n${assignmentLines || "none upcoming"}`;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function buildBriefing(name, units = [], assignments = []) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const pending = assignments.filter((a) => !a.completed);
  const dated = pending
    .filter((a) => a.dueDate)
    .map((a) => {
      const due = new Date(a.dueDate);
      due.setHours(0, 0, 0, 0);
      return { ...a, daysLeft: Math.round((due - today) / 86400000) };
    })
    .filter((a) => !Number.isNaN(a.daysLeft))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const label = (a) => `${a.title}${a.unitCode ? ` (${a.unitCode})` : ""}`;
  const overdue = dated.filter((a) => a.daysLeft < 0);
  const dueToday = dated.filter((a) => a.daysLeft === 0);
  const thisWeek = dated.filter((a) => a.daysLeft >= 0 && a.daysLeft <= 7);

  const lines = [`Welcome to EduMate, ${name}!`];

  if (!units.length && !pending.length) {
    lines.push(
      "You haven't added any units yet. Add your units and timetable, and I'll keep track of your assignments and deadlines."
    );
  } else {
    lines.push(`You have ${plural(units.length, "unit")} and ${plural(pending.length, "pending assignment")}.`);
    lines.push(
      `${plural(thisWeek.length, "deadline")} in the next 7 days${dueToday.length ? `, ${dueToday.length} due today` : ""}.`
    );
    if (overdue.length) {
      lines.push(`${overdue.length} overdue: ${overdue.slice(0, 3).map(label).join(", ")}.`);
    }
    const next = thisWeek[0];
    if (next) {
      const when = next.daysLeft === 0 ? "today" : next.daysLeft === 1 ? "tomorrow" : `in ${next.daysLeft} days`;
      lines.push(`Next up: ${label(next)}, ${when}.`);
    }
  }

  lines.push("How can I help you today?");
  return lines.join("\n");
}

function AIAssistant() {
  const { units, assignments, unitsLoading, unitsError } = useDashboard();

  const token = localStorage.getItem(TOKEN_KEY) || "";
  const briefKey = `${BRIEFING_KEY}_${token.slice(-16)}`;

  const [me, setMe] = useState(null);
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [voiceOn, setVoiceOn] = useState(() => localStorage.getItem(VOICE_KEY) === "1");
  const [talkMode, setTalkMode] = useState(false);
  const [briefing, setBriefing] = useState(() => sessionStorage.getItem(briefKey) || "");
  const scrollRef = useRef(null);
  const talkRef = useRef(false);
  const busyRef = useRef(false);
  const pendingSpeech = useRef("");
  talkRef.current = talkMode;
  const muted = localStorage.getItem(VOICE_KEY) === "0";
  const firstName = me?.name?.split(" ")[0] || "there";

  const {
    canListen, canSpeak, listening, speaking, voiceError,
    startListening, stopListening, speak, stopSpeaking,
  } = useVoice({
    onResult: (text) => (talkRef.current ? sendMessage(text) : setInput(text)),
    onInterim: (text) => setInput(text),
    shouldRestart: () => talkRef.current && !busyRef.current,
  });

  function speakWelcome(text) {
    speak(text, null, () => {
      pendingSpeech.current = text;
    });
  }

  useEffect(() => {
    let cancelled = false;
    setMe(null);
    setMessages([]);
    setConversationId(null);
    setError("");
    setBriefing(sessionStorage.getItem(briefKey) || "");
    if (!token) return;

    fetch(`${API_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((user) => {
        if (!cancelled && user) setMe(user);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (voiceError) setTalkMode(false);
  }, [voiceError]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    if (!me || briefing || unitsLoading) return;
    const t = setTimeout(() => {
      const text = unitsError
        ? `Welcome to EduMate, ${firstName}! How can I help you today?`
        : buildBriefing(firstName, units, assignments);
      sessionStorage.setItem(briefKey, text);
      setBriefing(text);
      if (!muted) speakWelcome(text);
    }, 300);
    return () => clearTimeout(t);
  }, [me, unitsLoading, unitsError, units, assignments]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const unlock = () => {
      const text = pendingSpeech.current;
      if (!text) return;
      pendingSpeech.current = "";
      speak(text);
    };
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, [speak]);

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setError("");
    setIsLoading(true);
    busyRef.current = true;

    try {
      let context = "";
      try {
        context = buildContext(units, assignments);
      } catch (ctxErr) {
        console.warn("Could not build context:", ctxErr);
      }

      const res = await fetch(`${API_URL}/api/chat/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}`,
        },
        body: JSON.stringify({
          conversationId,
          content: trimmed,
          context,
          voice: voiceOn || talkRef.current,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          res.status === 401
            ? "Your session expired. Please log in again."
            : data.error || `Server responded with ${res.status}`
        );
      }

      const reply = data.reply || "(No response)";
      setConversationId(data.conversationId);
      setMessages((prev) => [...prev, { role: "assistant", content: reply, sources: data.sources || [] }]);

      if (voiceOn || talkRef.current) {
        speak(reply, () => talkRef.current && startListening());
      }
    } catch (err) {
      console.error("AI chat error:", err);
      setTalkMode(false);
      setError(
        err instanceof TypeError
          ? "Couldn't reach the assistant. The server may be waking up (this can take up to a minute), please try again."
          : err.message
      );
    } finally {
      setIsLoading(false);
      busyRef.current = false;
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendMessage(input);
  }

  function handleNewChat() {
    stopListening();
    stopSpeaking();
    setTalkMode(false);
    setMessages([]);
    setConversationId(null);
    setInput("");
    setError("");
  }

  function toggleVoice() {
    const next = !voiceOn;
    setVoiceOn(next);
    localStorage.setItem(VOICE_KEY, next ? "1" : "0");
    if (!next) stopSpeaking();
  }

  function toggleTalk() {
    if (talkMode) {
      setTalkMode(false);
      stopListening();
      stopSpeaking();
    } else {
      setTalkMode(true);
      startListening();
    }
  }

  function toggleMic() {
    listening ? stopListening() : startListening();
  }

  const isIdle = messages.length === 0;

  return (
    <div className="ai-assistant-card">
      <div className="ai-header">
        <div className="ai-header-title">
          <div className="ai-header-badge">
            <Sparkles size={16} />
          </div>
          <h3>AI Assistant</h3>
        </div>
        <div className="ai-header-actions">
          {canSpeak && (
            <button
              type="button"
              className={`ai-icon-btn ${voiceOn ? "active" : ""}`}
              onClick={toggleVoice}
              title={voiceOn ? "Replies are read aloud (click to mute)" : "Read replies aloud"}
            >
              {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          )}
          {canListen && canSpeak && (
            <button
              type="button"
              className={`ai-icon-btn ${talkMode ? "active" : ""}`}
              onClick={toggleTalk}
              title="Talk mode (hands-free)"
            >
              <Headphones size={16} />
            </button>
          )}
          <button type="button" className="ai-new-chat-btn" onClick={handleNewChat}>
            New Chat
          </button>
        </div>
      </div>

      {isIdle ? (
        <div className="ai-idle">
          {briefing ? (
            <div className="ai-briefing">
              <p>{briefing}</p>
              {canSpeak && (
                <button type="button" className="ai-briefing-listen" onClick={() => speak(briefing)}>
                  <Volume2 size={14} /> Read aloud
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="ai-greeting">Hey {firstName}! 👋</p>
              <p className="ai-subtext">How can I help you today?</p>
            </>
          )}

          <div className="ai-quick-actions">
            {quickActions.map(({ icon: Icon, label, prompt }) => (
              <button
                type="button"
                key={label}
                className="ai-quick-action"
                onClick={() => sendMessage(prompt)}
              >
                <span className="ai-quick-action-label">
                  <Icon size={16} />
                  {label}
                </span>
                <span className="ai-quick-action-arrow">›</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="ai-start-chat-btn"
            onClick={() => sendMessage("Hi! What can you help me with?")}
          >
            <MessageSquarePlus size={16} />
            Start a new chat
          </button>
        </div>
      ) : (
        <div className="ai-thread" ref={scrollRef}>
          {messages.map((m, i) => (
            <div key={i} className={`ai-bubble ai-bubble-${m.role}`}>
              {m.content}
              {m.sources?.length > 0 && (
                <div className="ai-sources">
                  Sources: {m.sources.map((s) => `[${s.n}] ${s.title}`).join(" · ")}
                </div>
              )}
            </div>
          ))}
          {isLoading && (
            <div className="ai-bubble ai-bubble-assistant ai-typing-dots" aria-label="Thinking">
              <span />
              <span />
              <span />
            </div>
          )}
          {error && <div className="ai-error">{error}</div>}
        </div>
      )}

      {voiceError && <div className="ai-voice-status ai-voice-error">{voiceError}</div>}
      {(talkMode || speaking) && !voiceError && (
        <div className="ai-voice-status">
          {listening ? "Listening…" : speaking ? "Speaking…" : isLoading ? "Thinking…" : "Talk mode on"}
          {speaking && (
            <button type="button" className="ai-stop-btn" onClick={stopSpeaking}>
              Stop
            </button>
          )}
        </div>
      )}

      <form className="ai-input-row" onSubmit={handleSubmit}>
        {canListen && (
          <button
            type="button"
            className={`ai-mic-btn ${listening ? "listening" : ""}`}
            onClick={toggleMic}
            title={listening ? "Stop listening" : "Speak your message"}
          >
            {listening ? <Square size={14} /> : <Mic size={16} />}
          </button>
        )}
        <input
          type="text"
          placeholder={listening ? "Listening…" : "Ask anything…"}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isLoading}
          maxLength={4000}
        />
        <button type="submit" className="ai-send-btn" disabled={isLoading || !input.trim()}>
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

export default AIAssistant;