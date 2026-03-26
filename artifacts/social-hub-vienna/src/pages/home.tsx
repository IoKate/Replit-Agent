import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Loader2, ExternalLink, RotateCcw } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import type { ChatMessage } from "@workspace/api-client-react";

const BOOKING_URL = "https://www.thesocialhub.co/book-student-room/?hotelId=VIE01";
const TOUR_URL = "https://calendly.com/thesocialhub-vienna-student-tour";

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
    "Hi! I'm Sarah, your Social Hub Vienna assistant 👋 I can tell you about our all-inclusive rooms, prices, availability, and help you find the perfect place to live while studying in Vienna. What would you like to know?",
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
    <div
      className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-white font-semibold text-sm"
      style={{ backgroundColor: "#66BF8A" }}
    >
      S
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
  "What's included in the price?",
  "Where are you located?",
  "Can I book a tour?",
];

export default function Home() {
  const { messages, isTyping, error, sendMessage, reset } = useChat();
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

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

  const showQuickPrompts = messages.length === 1;

  return (
    <div className="flex flex-col h-screen bg-white">

      {/* Header */}
      <header
        className="flex-shrink-0 px-4 py-3 flex items-center justify-between border-b"
        style={{ borderColor: "#e8e8e8", backgroundColor: "#ffffff" }}
      >
        <div className="flex items-center gap-3">
          {/* Real Social Hub logo mark */}
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center p-1.5 flex-shrink-0"
            style={{ backgroundColor: "#66BF8A" }}
          >
            <img
              src={`${import.meta.env.BASE_URL}images/tsh-logo.svg`}
              alt="The Social Hub Vienna"
              className="w-full h-full object-contain"
              style={{ filter: "brightness(0) invert(1)" }}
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
              Sarah · Student Accommodation Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
                  <img
                    src={`${import.meta.env.BASE_URL}promo-guide.png`}
                    alt="Steps to your Semester Stay"
                    className="rounded-xl w-full max-w-xs shadow-md border border-gray-100"
                  />
                </div>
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
