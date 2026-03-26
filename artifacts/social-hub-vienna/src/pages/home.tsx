import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Loader2, ExternalLink, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ChatMessage } from "@workspace/api-client-react";

const BOOKING_URL = "https://www.socialhubhotels.com/vienna/";

const WELCOME_MESSAGE: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'm Sarah, your Social Hub Vienna assistant 👋 I can tell you about our rooms, prices, availability, and help you find the perfect place to live while studying in Vienna. What would you like to know?",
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
    <div className="w-8 h-8 rounded-full bg-primary flex-shrink-0 flex items-center justify-center">
      <img
        src={`${import.meta.env.BASE_URL}images/agent-avatar.svg`}
        alt="Sarah"
        className="w-full h-full rounded-full"
      />
    </div>
  );
}

function shouldShowBookingButton(content: string): boolean {
  const lower = content.toLowerCase();
  return (
    lower.includes("book") ||
    lower.includes("reserve") ||
    lower.includes("socialhubhotels.com") ||
    lower.includes("secure your room")
  );
}

export default function Home() {
  const { messages, isTyping, error, sendMessage, reset } = useChat();
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  const QUICK_PROMPTS = [
    "What rooms are available?",
    "How much does a studio cost?",
    "Where are you located?",
    "What's included in the price?",
  ];

  const showQuickPrompts = messages.length === 1;

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <header className="flex-shrink-0 border-b border-border bg-card px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center p-1.5">
            <img
              src={`${import.meta.env.BASE_URL}images/logo-mark.svg`}
              alt="Social Hub Vienna"
              className="w-full h-full object-contain invert brightness-0"
            />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight">Social Hub Vienna</h1>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-500 inline-block"></span>
              Sarah — AI Sales Assistant
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={reset}
            title="Start new conversation"
            className="text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            onClick={() => window.open(BOOKING_URL, "_blank")}
            className="gap-1.5"
          >
            Book Now <ExternalLink className="w-3.5 h-3.5" />
          </Button>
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
                className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "bg-muted text-foreground rounded-bl-sm"
                }`}
              >
                {msg.content || (isTyping && i === messages.length - 1 ? (
                  <span className="flex gap-1 items-center py-0.5">
                    <span className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </span>
                ) : null)}
              </div>

              {msg.role === "assistant" && msg.content && shouldShowBookingButton(msg.content) && (
                <button
                  onClick={() => window.open(BOOKING_URL, "_blank")}
                  className="mt-2 text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  Book at socialhubhotels.com <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        ))}

        {isTyping && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex gap-3 justify-start">
            <AgentAvatar />
            <div className="bg-muted px-4 py-3 rounded-2xl rounded-bl-sm">
              <span className="flex gap-1 items-center py-0.5">
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </span>
            </div>
          </div>
        )}

        {showQuickPrompts && (
          <div className="flex flex-wrap gap-2 mt-2">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => sendMessage(p)}
                className="text-sm px-3 py-1.5 rounded-full border border-border hover:border-primary hover:text-primary transition-colors bg-background"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="text-center text-sm text-destructive bg-destructive/10 rounded-xl px-4 py-3">
            {error}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex-shrink-0 border-t border-border bg-card px-4 py-3">
        <form onSubmit={handleSubmit} className="flex gap-2 items-end max-w-3xl mx-auto">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about rooms, prices, availability…"
            rows={1}
            className="flex-1 resize-none min-h-[44px] max-h-32 py-3"
          />
          <Button
            type="submit"
            size="icon"
            className="h-11 w-11 flex-shrink-0"
            disabled={!input.trim() || isTyping}
          >
            {isTyping ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </form>
        <p className="text-center text-xs text-muted-foreground mt-2">
          AI assistant · Rooms from €420/month · Vienna, Austria
        </p>
      </div>
    </div>
  );
}
