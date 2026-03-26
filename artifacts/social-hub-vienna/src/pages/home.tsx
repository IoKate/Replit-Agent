import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Loader2, ExternalLink, RotateCcw, Mic, PhoneCall, X } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import type { ChatMessage } from "@workspace/api-client-react";

const BOOKING_URL = "https://www.thesocialhub.co/book-student-room/?hotelId=VIE01";
const TOUR_URL = "https://calendly.com/thesocialhub-vienna-student-tour";
const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function renderInlineMarkdown(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={`${keyPrefix}-b${i}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`${keyPrefix}-t${i}`}>{part}</span>;
  });
}

function renderMessageContent(content: string) {
  const segments = content.split(/(https?:\/\/[^\s]+)/);
  return segments.map((seg, i) => {
    if (/^https?:\/\//.test(seg)) {
      const isCalendly = seg.includes("calendly.com");
      return (
        <a
          key={i}
          href={seg}
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-medium break-all"
          style={{ color: "#66BF8A" }}
        >
          {isCalendly ? "📅 Book a free tour" : seg}
        </a>
      );
    }
    return <span key={i}>{renderInlineMarkdown(seg, String(i))}</span>;
  });
}

const WELCOME_MESSAGE: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'm Larry, your Social Hub Vienna assistant 👋 I can tell you about our all-inclusive rooms, prices, availability, and help you find the perfect place to live while studying in Vienna. What would you like to know?",
};

function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim()) return;

      abortControllerRef.current?.abort();
      abortControllerRef.current = new AbortController();

      const userMessage: ChatMessage = { role: "user", content };
      const historyForApi = [...messages.filter((m) => m !== WELCOME_MESSAGE || messages.indexOf(m) !== 0), userMessage];

      setMessages((prev) => [...prev, userMessage, { role: "assistant", content: "" }]);
      setIsTyping(true);
      setError(null);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: historyForApi }),
          signal: abortControllerRef.current.signal,
        });

        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        if (!response.body) throw new Error("No response body");

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const dataStr = line.slice(6).trim();
            if (!dataStr || dataStr === "[DONE]") continue;
            try {
              const data = JSON.parse(dataStr) as { content?: string; done?: boolean; error?: string };
              if (data.content) {
                setMessages((prev) => {
                  const updated = [...prev];
                  const last = updated[updated.length - 1];
                  if (last.role === "assistant") {
                    updated[updated.length - 1] = { ...last, content: last.content + data.content };
                  }
                  return updated;
                });
              }
              if (data.done || data.error) break;
            } catch {
              // skip malformed SSE chunks
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Chat error:", err);
        setError("Something went wrong. Please try again.");
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last.role === "assistant" && last.content === "") return prev.slice(0, -1);
          return prev;
        });
      } finally {
        setIsTyping(false);
        abortControllerRef.current = null;
      }
    },
    [messages]
  );

  const reset = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([WELCOME_MESSAGE]);
    setError(null);
    setIsTyping(false);
  }, []);

  return { messages, isTyping, error, sendMessage, reset };
}

function AgentAvatar() {
  return (
    <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center">
      <img
        src={`${import.meta.env.BASE_URL}images/tsh-logo.svg`}
        alt="Larry"
        className="w-full h-full object-contain"
        style={{ filter: "brightness(0)" }}
      />
    </div>
  );
}

function TypingDots({ color = "#66BF8A" }: { color?: string }) {
  return (
    <span className="flex gap-1 items-center py-0.5">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="w-2 h-2 rounded-full animate-bounce"
          style={{ backgroundColor: color, animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

function shouldShowPromoGuide(content: string): boolean {
  return /PR-SEM-[A-Z]+/.test(content);
}

const DURATION_OPTIONS = [
  "4 months", "5 months", "6 months", "7 months",
  "8 months", "9 months", "10 months", "11 months", "12 months",
];

function shouldShowDurationOptions(content: string): boolean {
  return content.toLowerCase().includes("how long are you planning to stay");
}

const ROOM_OPTIONS = ["Executive Double", "Deluxe Double", "Executive Studio"];

function shouldShowRoomOptions(content: string): boolean {
  return content.toLowerCase().includes("which room type interests you");
}

function shouldShowContactForm(content: string): boolean {
  return content.toLowerCase().includes("fill in our contact form");
}

function shouldShowBookingButton(content: string): boolean {
  const lower = content.toLowerCase();
  return (
    lower.includes("book") ||
    lower.includes("reserve") ||
    lower.includes("socialhubhotels.com") ||
    lower.includes("secure your room") ||
    lower.includes("check availability")
  );
}

const QUICK_PROMPTS = [
  "Book Student Accommodation",
  "Extend my current booking",
  "What's included in the price?",
  "Can I book a tour?",
];

function ContactModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", university: "", message: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    try {
      const res = await fetch(`${API_BASE}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setStatus("sent");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.4)" }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 text-xl font-bold leading-none">✕</button>

        {status === "sent" ? (
          <div className="text-center py-8">
            <div className="text-4xl mb-3">✅</div>
            <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "Rubik, sans-serif" }}>We'll be in touch!</h2>
            <p className="text-gray-500 text-sm">A member of our team will get back to you shortly.</p>
            <button onClick={onClose} className="mt-6 px-6 py-2 rounded-full text-white text-sm font-semibold" style={{ background: "#66BF8A" }}>Close</button>
          </div>
        ) : (
          <>
            <h2 className="text-lg font-bold mb-1" style={{ fontFamily: "Rubik, sans-serif" }}>Contact a Representative</h2>
            <p className="text-gray-500 text-sm mb-5">Fill in your details and our team will be in touch shortly.</p>
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <input
                required
                placeholder="Your name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2"
                style={{ fontFamily: "Rubik, sans-serif" }}
              />
              <input
                required
                type="email"
                placeholder="Email address"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2"
                style={{ fontFamily: "Rubik, sans-serif" }}
              />
              <input
                placeholder="University (optional)"
                value={form.university}
                onChange={(e) => setForm((f) => ({ ...f, university: e.target.value }))}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2"
                style={{ fontFamily: "Rubik, sans-serif" }}
              />
              <textarea
                required
                placeholder="What would you like help with?"
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                rows={3}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 resize-none"
                style={{ fontFamily: "Rubik, sans-serif" }}
              />
              {status === "error" && <p className="text-red-500 text-xs">Something went wrong — please try again.</p>}
              <button
                type="submit"
                disabled={status === "sending"}
                className="mt-1 py-2.5 rounded-full text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ background: "#66BF8A", fontFamily: "Rubik, sans-serif" }}
              >
                {status === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Message"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

type VoicePhase = "listening" | "thinking" | "speaking" | "idle";

function getSpeechRecognitionCtor() {
  return (
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognition }).webkitSpeechRecognition ||
    null
  );
}

function stripForSpeech(text: string) {
  return text
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/https?:\/\/[^\s]+/g, "")
    .replace(/[\u{1F300}-\u{1FFFF}]/gu, "")
    .trim();
}

export default function Home() {
  const { messages, isTyping, error, sendMessage, reset } = useChat();
  const [input, setInput] = useState("");
  const [showContact, setShowContact] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("idle");
  const [interimText, setInterimText] = useState("");
  const recognitionRef = useRef<unknown>(null);
  const isVoiceModeRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevIsTypingRef = useRef(false);

  useEffect(() => { isVoiceModeRef.current = isVoiceMode; }, [isVoiceMode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const startVoiceListening = useCallback((forConversation = false) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    let finalTranscript = "";
    recognition.onstart = () => {
      setIsListening(true);
      if (forConversation) setVoicePhase("listening");
    };
    recognition.onresult = (e: SpeechRecognitionEvent) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalTranscript += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      if (forConversation) setInterimText(finalTranscript || interim);
      else setInput((prev) => (prev ? `${prev} ${finalTranscript || interim}` : (finalTranscript || interim)));
    };
    recognition.onerror = () => {
      setIsListening(false);
      if (forConversation) setVoicePhase("idle");
    };
    recognition.onend = () => {
      setIsListening(false);
      setInterimText("");
      if (forConversation && isVoiceModeRef.current && finalTranscript.trim()) {
        setVoicePhase("thinking");
        sendMessage(finalTranscript.trim());
      } else if (forConversation && isVoiceModeRef.current) {
        setTimeout(() => startVoiceListening(true), 800);
      }
    };
    recognitionRef.current = recognition;
    recognition.start();
  }, [sendMessage]);

  const speakResponse = useCallback((text: string) => {
    window.speechSynthesis?.cancel();
    const clean = stripForSpeech(text);
    if (!clean) return;

    const doSpeak = (voices: SpeechSynthesisVoice[]) => {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "en-GB";
      utter.rate = 0.97;
      utter.pitch = 1.1;
      utter.volume = 1;

      const priority = [
        voices.find(v => v.name === "Google UK English Female"),
        voices.find(v => v.name === "Google US English"),
        voices.find(v => v.name.includes("Samantha")),
        voices.find(v => v.name.includes("Karen")),
        voices.find(v => v.name.includes("Moira")),
        voices.find(v => v.name.toLowerCase().includes("female") && v.lang.startsWith("en")),
        voices.find(v => v.lang.startsWith("en-GB")),
        voices.find(v => v.lang.startsWith("en")),
      ].find(Boolean);

      if (priority) utter.voice = priority;

      utter.onend = () => {
        if (isVoiceModeRef.current) {
          setTimeout(() => startVoiceListening(true), 400);
        }
      };
      setVoicePhase("speaking");
      window.speechSynthesis.speak(utter);
    };

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      doSpeak(voices);
    } else {
      window.speechSynthesis.onvoiceschanged = () => {
        doSpeak(window.speechSynthesis.getVoices());
      };
    }
  }, [startVoiceListening]);

  useEffect(() => {
    if (prevIsTypingRef.current && !isTyping && isVoiceModeRef.current) {
      const last = [...messages].reverse().find(m => m.role === "assistant");
      if (last?.content) speakResponse(last.content);
    }
    prevIsTypingRef.current = isTyping;
  }, [isTyping, messages, speakResponse]);

  const enterVoiceMode = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) { alert("Voice mode isn't supported in this browser. Try Chrome or Edge."); return; }
    setIsVoiceMode(true);
    setVoicePhase("listening");
    setTimeout(() => startVoiceListening(true), 300);
  };

  const exitVoiceMode = () => {
    setIsVoiceMode(false);
    setVoicePhase("idle");
    setInterimText("");
    window.speechSynthesis?.cancel();
    (recognitionRef.current as { stop: () => void } | null)?.stop();
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isTyping) return;
    setInput("");
    sendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const toggleVoice = () => {
    if (isListening) {
      (recognitionRef.current as { stop: () => void } | null)?.stop();
      setIsListening(false);
      return;
    }
    startVoiceListening(false);
  };

  const showQuickPrompts = messages.length === 1;

  return (
    <div className="flex flex-col h-screen bg-white">
      {showContact && <ContactModal onClose={() => setShowContact(false)} />}

      {/* Voice Conversation Overlay */}
      {isVoiceMode && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center"
          style={{ background: "rgba(0,0,0,0.92)" }}
        >
          {/* Animated rings */}
          <div className="relative flex items-center justify-center mb-10">
            {voicePhase === "listening" && (
              <>
                <div className="absolute w-36 h-36 rounded-full border-2 animate-ping opacity-20" style={{ borderColor: "#66BF8A" }} />
                <div className="absolute w-28 h-28 rounded-full border-2 animate-ping opacity-30" style={{ borderColor: "#66BF8A", animationDelay: "150ms" }} />
              </>
            )}
            {voicePhase === "speaking" && (
              <>
                <div className="absolute w-36 h-36 rounded-full border-2 animate-ping opacity-20" style={{ borderColor: "#FFEB66" }} />
                <div className="absolute w-28 h-28 rounded-full border-2 animate-ping opacity-30" style={{ borderColor: "#FFEB66", animationDelay: "200ms" }} />
              </>
            )}
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center"
              style={{ backgroundColor: voicePhase === "listening" ? "#66BF8A" : voicePhase === "speaking" ? "#FFEB66" : "#1f2937" }}
            >
              <img
                src={`${import.meta.env.BASE_URL}images/tsh-logo.svg`}
                alt="Larry"
                className="w-12 h-12 object-contain"
                style={{ filter: voicePhase === "speaking" ? "brightness(0)" : "brightness(0) invert(1)" }}
              />
            </div>
          </div>

          {/* Status text */}
          <p className="text-white text-xl font-semibold mb-2" style={{ fontFamily: "Rubik, sans-serif" }}>
            {voicePhase === "listening" ? "Listening…" : voicePhase === "thinking" ? "Larry is thinking…" : voicePhase === "speaking" ? "Larry is speaking…" : ""}
          </p>
          {interimText && voicePhase === "listening" && (
            <p className="text-gray-400 text-sm max-w-xs text-center mt-1 italic">"{interimText}"</p>
          )}

          {/* Stop button */}
          <button
            onClick={exitVoiceMode}
            className="mt-10 flex items-center gap-2 px-6 py-3 rounded-full font-semibold text-sm"
            style={{ backgroundColor: "#ef4444", color: "#ffffff", fontFamily: "Rubik, sans-serif" }}
          >
            <X className="w-4 h-4" /> End conversation
          </button>
        </div>
      )}

      {/* Header */}
      <header
        className="flex-shrink-0 px-4 py-3 flex items-center justify-between border-b"
        style={{ borderColor: "#e8e8e8", backgroundColor: "#ffffff" }}
      >
        <div className="flex items-center gap-3">
          {/* Real Social Hub logo mark */}
          <div className="w-9 h-9 flex items-center justify-center flex-shrink-0">
            <img
              src={`${import.meta.env.BASE_URL}images/tsh-logo.svg`}
              alt="The Social Hub Vienna"
              className="w-full h-full object-contain"
              style={{ filter: "brightness(0)" }}
            />
          </div>
          <div>
            <h1 className="font-semibold text-sm leading-tight" style={{ color: "#000000" }}>
              The Social Hub Vienna
            </h1>
            <p className="text-xs flex items-center gap-1.5" style={{ color: "#6b7280" }}>
              <span
                className="w-1.5 h-1.5 rounded-full inline-block"
                style={{ backgroundColor: "#66BF8A" }}
              />
              Larry · Student Accommodation Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={enterVoiceMode}
            title="Start voice conversation"
            className="p-2 rounded-lg transition-colors hover:bg-gray-100 flex items-center gap-1.5 text-xs font-semibold"
            style={{ color: "#66BF8A" }}
          >
            <PhoneCall className="w-4 h-4" />
            <span className="hidden sm:inline">Voice</span>
          </button>
          <button
            onClick={reset}
            title="Start new conversation"
            className="p-2 rounded-lg transition-colors hover:bg-gray-100"
            style={{ color: "#6b7280" }}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <a
            href={BOOKING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-4 py-2 rounded text-sm font-semibold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "#FFEB66",
              color: "#000000",
              borderRadius: "4px",
            }}
          >
            Book Now <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && <AgentAvatar />}

            <div className={`max-w-[75%] ${msg.role === "user" ? "order-first" : ""}`}>
              <div
                className="px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap"
                style={{
                  borderRadius: msg.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  backgroundColor: msg.role === "user" ? "#66BF8A" : "#f3f4f6",
                  color: msg.role === "user" ? "#ffffff" : "#111111",
                }}
              >
                {msg.content
                  ? (msg.role === "assistant" ? renderMessageContent(msg.content) : msg.content)
                  : (isTyping && i === messages.length - 1 ? (
                    <TypingDots color={msg.role === "user" ? "#ffffff" : "#66BF8A"} />
                  ) : null)}
              </div>

              {msg.role === "assistant" && msg.content && shouldShowBookingButton(msg.content) && (
                <a
                  href={BOOKING_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 text-xs font-semibold flex items-center gap-1 hover:underline"
                  style={{ color: "#66BF8A" }}
                >
                  Check availability at thesocialhub.co <ExternalLink className="w-3 h-3" />
                </a>
              )}

              {msg.role === "assistant" && msg.content && shouldShowDurationOptions(msg.content) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => sendMessage(opt)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 transition-colors hover:text-white"
                      style={{
                        borderColor: "#66BF8A",
                        color: "#66BF8A",
                        background: "white",
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.background = "#66BF8A";
                        (e.currentTarget as HTMLButtonElement).style.color = "white";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.background = "white";
                        (e.currentTarget as HTMLButtonElement).style.color = "#66BF8A";
                      }}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {msg.role === "assistant" && msg.content && shouldShowRoomOptions(msg.content) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {ROOM_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => sendMessage(opt)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 transition-colors"
                      style={{
                        borderColor: "#66BF8A",
                        color: "#66BF8A",
                        background: "white",
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.background = "#66BF8A";
                        (e.currentTarget as HTMLButtonElement).style.color = "white";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLButtonElement).style.background = "white";
                        (e.currentTarget as HTMLButtonElement).style.color = "#66BF8A";
                      }}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {msg.role === "assistant" && msg.content && shouldShowPromoGuide(msg.content) && (
                <div className="mt-3">
                  <a
                    href={`${import.meta.env.BASE_URL}promo-guide.png`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open full size"
                  >
                    <img
                      src={`${import.meta.env.BASE_URL}promo-guide.png`}
                      alt="Steps to your Semester Stay"
                      className="rounded-xl w-full max-w-xs shadow-md border border-gray-100 hover:opacity-90 transition-opacity cursor-pointer"
                    />
                  </a>
                  <p className="text-xs text-gray-400 mt-1">Tap to open full size</p>
                </div>
              )}

              {msg.role === "assistant" && msg.content && shouldShowContactForm(msg.content) && (
                <button
                  onClick={() => setShowContact(true)}
                  className="mt-3 flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full text-white"
                  style={{ background: "#66BF8A", fontFamily: "Rubik, sans-serif" }}
                >
                  📋 Submit Contact Form
                </button>
              )}
            </div>
          </div>
        ))}

        {/* Standalone typing indicator (between messages) */}
        {isTyping && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex gap-3 justify-start">
            <AgentAvatar />
            <div
              className="px-4 py-3"
              style={{ backgroundColor: "#f3f4f6", borderRadius: "18px 18px 18px 4px" }}
            >
              <TypingDots color="#66BF8A" />
            </div>
          </div>
        )}

        {/* Quick prompts */}
        {showQuickPrompts && (
          <div className="flex flex-wrap gap-2 mt-2">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => sendMessage(p)}
                className="text-sm px-3 py-1.5 border transition-all hover:opacity-80 font-medium"
                style={{
                  borderRadius: "4px",
                  borderColor: "#FFEB66",
                  backgroundColor: "#FFFBDD",
                  color: "#000000",
                }}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div
            className="text-center text-sm px-4 py-3 rounded"
            style={{ backgroundColor: "#fef2f2", color: "#dc2626" }}
          >
            {error}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <div
        className="flex-shrink-0 border-t px-4 py-3"
        style={{ borderColor: "#e8e8e8", backgroundColor: "#ffffff" }}
      >
        <form onSubmit={handleSubmit} className="flex gap-2 items-end max-w-3xl mx-auto">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about rooms, prices, what's included…"
            rows={1}
            className="flex-1 resize-none min-h-[44px] max-h-32 py-3 focus-visible:ring-0 focus-visible:border-[#66BF8A]"
            style={{ borderRadius: "6px", borderColor: "#e8e8e8" }}
          />
          <button
            type="button"
            onClick={toggleVoice}
            title={isListening ? "Stop listening" : "Speak your message"}
            className="h-11 w-11 flex-shrink-0 flex items-center justify-center transition-all"
            style={{
              backgroundColor: isListening ? "#ef4444" : "#f3f4f6",
              borderRadius: "6px",
              color: isListening ? "#ffffff" : "#6b7280",
            }}
          >
            <Mic className={`w-4 h-4 ${isListening ? "animate-pulse" : ""}`} />
          </button>
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            className="h-11 w-11 flex-shrink-0 flex items-center justify-center transition-opacity disabled:opacity-40"
            style={{
              backgroundColor: "#66BF8A",
              borderRadius: "6px",
              color: "#ffffff",
            }}
          >
            {isTyping ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
        <p className="text-center text-xs mt-2" style={{ color: "#9ca3af" }}>
          All-inclusive student stay · Vienna, Austria ·{" "}
          <a
            href={TOUR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
            style={{ color: "#66BF8A" }}
          >
            Book a free tour
          </a>
        </p>
      </div>
    </div>
  );
}
