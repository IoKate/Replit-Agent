import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, Sparkles, User, ExternalLink, Loader2, Minimize2, Maximize2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import { useChat } from "@/hooks/use-chat";

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const { messages, isTyping, error, sendMessage } = useChat();

  const handleOpen = () => {
    setIsOpen(true);
    setHasUnread(false);
    
    // Add initial greeting if empty
    if (messages.length === 0) {
      // We don't push this to the hook because it's just local UI state, 
      // but to keep it simple and in sync with the backend history, we might want a silent initialized state.
      // For now, let's just let the user initiate, or we can render a static greeting at the top.
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim() && !isTyping) {
      sendMessage(inputValue);
      setInputValue("");
    }
  };

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isTyping, isOpen]);

  // Check if assistant message suggests booking
  const shouldShowBookingLink = (content: string) => {
    const lower = content.toLowerCase();
    return lower.includes("book") || lower.includes("reserve") || lower.includes("availability");
  };

  return (
    <>
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95, transition: { duration: 0.2 } }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className={cn(
                "mb-4 bg-card rounded-2xl shadow-2xl border border-border/50 overflow-hidden flex flex-col origin-bottom-right transition-all duration-300",
                isExpanded ? "w-[85vw] max-w-2xl h-[80vh]" : "w-[380px] h-[600px] max-h-[calc(100vh-120px)]"
              )}
            >
              {/* Header */}
              <div className="bg-primary p-4 flex items-center justify-between text-primary-foreground">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center overflow-hidden border border-white/30 p-1">
                      <img 
                        src={`${import.meta.env.BASE_URL}images/agent-avatar.png`} 
                        alt="Agent Avatar" 
                        className="w-full h-full object-cover rounded-full bg-white"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 border-2 border-primary rounded-full"></span>
                  </div>
                  <div>
                    <h3 className="font-bold text-sm leading-tight">Sarah from Social Hub</h3>
                    <p className="text-xs text-primary-foreground/80 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> AI Sales Assistant
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-primary-foreground hover:bg-black/10 hover:text-primary-foreground"
                    onClick={() => setIsExpanded(!isExpanded)}
                  >
                    {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-primary-foreground hover:bg-black/10 hover:text-primary-foreground"
                    onClick={() => setIsOpen(false)}
                  >
                    <X className="w-5 h-5" />
                  </Button>
                </div>
              </div>

              {/* Chat Area */}
              <div className="flex-1 overflow-y-auto p-4 bg-muted/30">
                <div className="flex flex-col space-y-4">
                  
                  {/* Initial Greeting */}
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }} 
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 max-w-[85%]"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-4 h-4 text-primary" />
                    </div>
                    <div className="bg-card border border-border shadow-sm rounded-2xl rounded-tl-sm p-4 text-sm text-foreground">
                      <p>Hi there! 👋 I'm Sarah, your virtual assistant for Social Hub Vienna. I can help you find the perfect room, check prices, or answer any questions about our amenities. What brings you to Vienna?</p>
                    </div>
                  </motion.div>

                  {/* Messages */}
                  {messages.map((msg, idx) => (
                    <motion.div 
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "flex items-start gap-3",
                        msg.role === "user" ? "flex-row-reverse self-end max-w-[85%]" : "max-w-[85%]"
                      )}
                    >
                      {msg.role === "assistant" ? (
                         <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                           <Sparkles className="w-4 h-4 text-primary" />
                         </div>
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 border border-border">
                          <User className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                      
                      <div className={cn(
                        "rounded-2xl p-4 text-sm shadow-sm flex flex-col gap-3",
                        msg.role === "user" 
                          ? "bg-foreground text-background rounded-tr-sm" 
                          : "bg-card border border-border rounded-tl-sm text-foreground"
                      )}>
                        {msg.content ? (
                          <div className="whitespace-pre-wrap leading-relaxed">
                            {msg.content}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 h-5 px-2">
                            <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                          </div>
                        )}

                        {/* Smart Booking Link Injection */}
                        {msg.role === "assistant" && shouldShowBookingLink(msg.content) && !isTyping && (
                           <div className="mt-2 pt-3 border-t border-border/50">
                             <Button 
                               size="sm" 
                               className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                               onClick={() => window.open("https://www.socialhubhotels.com/vienna/", "_blank")}
                              >
                               Book Your Room Now <ExternalLink className="w-3 h-3" />
                             </Button>
                           </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                  
                  {error && (
                    <div className="text-center p-2 bg-destructive/10 text-destructive text-xs rounded-lg mx-4">
                      {error}
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              </div>

              {/* Input Area */}
              <div className="p-4 bg-card border-t border-border">
                <form onSubmit={handleSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Type your message..."
                    disabled={isTyping}
                    className="flex-1 bg-muted/50 border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all disabled:opacity-50"
                  />
                  <Button 
                    type="submit" 
                    size="icon" 
                    disabled={!inputValue.trim() || isTyping}
                    className="rounded-xl h-[46px] w-[46px] shrink-0"
                  >
                    {isTyping ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                  </Button>
                </form>
                <div className="text-center mt-3">
                  <p className="text-[10px] text-muted-foreground uppercase font-semibold tracking-widest">
                    Powered by Social Hub AI
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleOpen}
          className={cn(
            "w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 z-50 hover-elevate",
            isOpen ? "bg-secondary text-secondary-foreground scale-90 opacity-0 pointer-events-none" : "bg-primary text-primary-foreground"
          )}
        >
          <MessageCircle className="w-8 h-8" />
          
          {hasUnread && !isOpen && (
            <span className="absolute top-0 right-0 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 border-2 border-primary"></span>
            </span>
          )}
        </motion.button>
      </div>
    </>
  );
}
