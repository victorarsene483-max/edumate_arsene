import { useCallback, useEffect, useRef, useState } from "react";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
const LANG = navigator.language || "en-US";

const clean = (t) =>
  t.replace(/\[(.*?)\]\(.*?\)/g, "$1").replace(/[*_`#>~]/g, "").replace(/\s+/g, " ").trim();

function pickVoice() {
  const base = LANG.split("-")[0];
  const rank = (v) =>
    /natural|online/i.test(v.name) ? 3 : /google/i.test(v.name) ? 2 : v.localService ? 0 : 1;
  return (
    (synth?.getVoices() || [])
      .filter((v) => v.lang.startsWith(base))
      .sort((a, b) => rank(b) - rank(a))[0] || null
  );
}

export function useVoice({ onResult, onInterim, shouldRestart } = {}) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const recRef = useRef(null);
  const startRef = useRef(null);
  const speakingRef = useRef(false);
  const silentRef = useRef(0);
  const voiceRef = useRef(null);
  const cb = useRef({});
  cb.current = { onResult, onInterim, shouldRestart };

  const markSpeaking = useCallback((v) => {
    speakingRef.current = v;
    setSpeaking(v);
  }, []);

  useEffect(() => {
    if (!synth) return;
    const load = () => (voiceRef.current = pickVoice());
    load();
    synth.addEventListener("voiceschanged", load);
    return () => synth.removeEventListener("voiceschanged", load);
  }, []);

  const stopSpeaking = useCallback(() => {
    synth?.cancel();
    markSpeaking(false);
  }, [markSpeaking]);

  const startListening = useCallback(() => {
    if (!SR || recRef.current) return;
    synth?.cancel();
    markSpeaking(false);
    setVoiceError("");

    const rec = new SR();
    rec.lang = LANG;
    rec.interimResults = true;
    let failed = false;

    rec.onresult = (e) => {
      let finalText = "";
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else interim += t;
      }
      if (interim) cb.current.onInterim?.(interim);
      if (finalText) {
        silentRef.current = 0;
        cb.current.onResult?.(finalText.trim());
      }
    };

    rec.onerror = (e) => {
      if (e.error === "no-speech") {
        silentRef.current += 1;
        return;
      }
      if (e.error === "aborted") return;
      failed = true;
      setVoiceError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone access is blocked. Allow it in your browser's site settings."
          : e.error === "audio-capture"
          ? "No microphone found."
          : e.error === "network"
          ? "Speech recognition needs an internet connection."
          : "Voice input failed. Please try again."
      );
    };

    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      if (failed) return;
      if (silentRef.current >= 3) {
        silentRef.current = 0;
        setVoiceError("Talk mode paused, no speech heard. Tap the mic to continue.");
        return;
      }
      if (cb.current.shouldRestart?.() && !speakingRef.current) {
        setTimeout(() => startRef.current?.(), 300);
      }
    };

    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      recRef.current = null;
    }
  }, [markSpeaking]);

  startRef.current = startListening;

  const stopListening = useCallback(() => recRef.current?.stop(), []);

  const speak = useCallback(
    (text, onDone, onBlocked) => {
      if (!synth || !text) return onDone?.();
      synth.cancel();
      const chunks = clean(text).match(/[^.!?\n]+[.!?]*/g) || [];
      if (!chunks.length) return onDone?.();
      markSpeaking(true);
      chunks.forEach((chunk, i) => {
        const u = new SpeechSynthesisUtterance(chunk.trim());
        u.lang = LANG;
        u.rate = 1.05;
        if (voiceRef.current) u.voice = voiceRef.current;
        if (i === chunks.length - 1) {
          u.onend = () => {
            markSpeaking(false);
            onDone?.();
          };
        }
        u.onerror = (e) => {
          if (e.error === "not-allowed") {
            markSpeaking(false);
            onBlocked?.(); 
          } else if (e.error !== "interrupted" && e.error !== "canceled") {
            markSpeaking(false);
          }
        };
        synth.speak(u);
      });
    },
    [markSpeaking]
  );

  useEffect(
    () => () => {
      recRef.current?.abort();
      synth?.cancel();
    },
    []
  );

  return {
    canListen: Boolean(SR),
    canSpeak: Boolean(synth),
    listening,
    speaking,
    voiceError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}