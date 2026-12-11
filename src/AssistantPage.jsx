import { useState, useEffect, useRef } from "react";
import { Sparkles, Plus, Trash2, Send, Mic, Square, Volume2, VolumeX } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { apiFetch } from "./api.js";
import { getDaysUntil } from "./DashboardUtils.js";
import { useVoice } from "./useVoice.js";
import { PageHeader, EmptyState, Skeleton, ConfirmDialog } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import "./AssistantPage.css";

const QUICK_PROMPTS = [
  { label: "Quiz me (5 Qs)", text: "Create a 5-question practice quiz from my current unit and notes." },
  { label: "Summarize notes", text: "Summarize the key concepts from my uploaded documents." },
  { label: "Study plan", text: "Build a focused study plan for my upcoming deadlines this week." },
];

function AssistantPage() {
  const { units, assignments } = useDashboard();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [focusUnitId, setFocusUnitId] = useState("all");
  const [voiceOn, setVoiceOn] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const scrollRef = useRef(null);

  const { canListen, canSpeak, listening, startListening, stopListening, speak, stopSpeaking } =
    useVoice({
      onResult: (text) => setInput(text),
      onInterim: (text) => setInput(text),
    });

  async function loadConversations() {
    setLoadingThreads(true);
    try {
      const list = await apiFetch("/api/chat/conversations");
      setConversations(Array.isArray(list) ? list : []);
    } catch (err) {
      showToast({ message: err.message || "Could not load conversations.", type: "error" });
    } finally {
      setLoadingThreads(false);
    }
  }

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  async function selectConversation(id) {
    setActiveId(id);
    setLoadingMsgs(true);
    try {
      const msgs = await apiFetch(`/api/chat/conversations/${id}/messages`);
      setMessages(Array.isArray(msgs) ? msgs : []);
    } catch (err) {
      showToast({ message: err.message || "Could not load messages.", type: "error" });
    } finally {
      setLoadingMsgs(false);
    }
  }

  function startNewChat() {
    stopListening();
    stopSpeaking();
    setActiveId(null);
    setMessages([]);
    setInput("");
  }

  function buildStudentContext() {
    const scopedUnits =
      focusUnitId === "all" ? units : units.filter((u) => String(u.id) === focusUnitId);
    const upcoming = assignments
      .filter((a) => !a.completed && (focusUnitId === "all" || String(a.unitId) === focusUnitId))
      .map((a) => ({ ...a, daysLeft: getDaysUntil(a.dueDate) }))
      .filter((a) => a.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 6);

    const uLines = scopedUnits.map((u) => `- ${u.code}: ${u.name} (${u.progress}%)`).join("\n");
    const aLines = upcoming.map((a) => `- ${a.title} (due in ${a.daysLeft}d)`).join("\n");
    return `Units:\n${uLines || "none"}\n\nUpcoming:\n${aLines || "none"}`;
  }

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setSending(true);

    try {
      const data = await apiFetch("/api/chat/messages", {
        method: "POST",
        body: JSON.stringify({
          conversationId: activeId,
          content: trimmed,
          context: buildStudentContext(),
          voice: voiceOn,
        }),
      });

      const nextId = data.conversationId;
      setActiveId(nextId);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply || "(No reply)", sources: data.sources || [] },
      ]);
      if (voiceOn && data.reply) speak(data.reply);
      loadConversations();
    } catch (err) {
      showToast({ message: err.message || "AI request failed.", type: "error" });
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteConversation() {
    if (!confirmDelete) return;
    try {
      await apiFetch(`/api/chat/conversations/${confirmDelete.id}`, { method: "DELETE" });
      if (activeId === confirmDelete.id) startNewChat();
      await loadConversations();
      showToast({ message: "Conversation deleted.", type: "info" });
    } catch (err) {
      showToast({ message: err.message || "Could not delete conversation.", type: "error" });
    } finally {
      setConfirmDelete(null);
    }
  }

  return (
    <div className="assistant-page">
      <PageHeader
        title="AI Assistant Studio"
        subtitle="Document-grounded study tutor, quiz generator, and conversation history."
        actions={
          <button type="button" className="ui-btn-primary" onClick={startNewChat}>
            <Plus size={16} />
            New Chat
          </button>
        }
      />

      <div className="assistant-shell">
        <aside className="assistant-threads-panel">
          <strong style={{ font: "700 13px var(--font-display)" }}>Conversations</strong>
          {loadingThreads ? (
            <Skeleton height={40} count={4} />
          ) : conversations.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-2)" }}>
              No saved chats yet. Ask a question to start one.
            </p>
          ) : (
            <div className="assistant-threads-list">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className={`assistant-thread-item ${activeId === c.id ? "is-active" : ""}`}
                  onClick={() => selectConversation(c.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && selectConversation(c.id)}
                >
                  <span className="assistant-thread-title">{c.title}</span>
                  <button
                    type="button"
                    className="assistant-thread-del"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDelete(c);
                    }}
                    aria-label="Delete conversation"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        <section className="assistant-chat-panel">
          <div className="assistant-chat-topbar">
            <div className="assistant-prompts">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="assistant-prompt-chip"
                  onClick={() => sendMessage(p.text)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <select
                className="assistant-select"
                value={focusUnitId}
                onChange={(e) => setFocusUnitId(e.target.value)}
                aria-label="Scope AI context to unit"
              >
                <option value="all">All units context</option>
                {units.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.code}
                  </option>
                ))}
              </select>
              {canSpeak && (
                <button
                  type="button"
                  className="ui-btn-secondary"
                  style={{ padding: "7px 10px" }}
                  onClick={() => {
                    const next = !voiceOn;
                    setVoiceOn(next);
                    if (!next) stopSpeaking();
                  }}
                  title={voiceOn ? "Mute voice replies" : "Read replies aloud"}
                >
                  {voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
                </button>
              )}
            </div>
          </div>

          <div className="assistant-messages" ref={scrollRef}>
            {loadingMsgs ? (
              <Skeleton height={56} count={3} />
            ) : messages.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="Start a study conversation"
                description="Ask about concepts, code, past papers, or your uploaded PDFs."
              />
            ) : (
              messages.map((m, idx) => (
                <div
                  key={m.id || idx}
                  className={`assistant-bubble ${m.role === "user" ? "is-user" : "is-assistant"}`}
                >
                  {m.content}
                  {m.sources?.length > 0 && (
                    <div className="assistant-sources">
                      Sources: {m.sources.map((s) => `[${s.n}] ${s.title}`).join(" · ")}
                    </div>
                  )}
                </div>
              ))
            )}
            {sending && (
              <div className="assistant-bubble is-assistant">Thinking…</div>
            )}
          </div>

          <form
            className="assistant-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
          >
            {canListen && (
              <button
                type="button"
                className="ui-btn-secondary"
                style={{ padding: "9px 11px" }}
                onClick={() => (listening ? stopListening() : startListening())}
                aria-label={listening ? "Stop voice input" : "Start voice input"}
              >
                {listening ? <Square size={15} /> : <Mic size={15} />}
              </button>
            )}
            <input
              type="text"
              className="assistant-input"
              placeholder={listening ? "Listening…" : "Ask EduMate anything about your courses…"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              maxLength={4000}
            />
            <button type="submit" className="ui-btn-primary" disabled={sending || !input.trim()}>
              <Send size={15} />
              Send
            </button>
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete conversation?"
        message={`Permanently delete "${confirmDelete?.title || "this chat"}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteConversation}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

export default AssistantPage;