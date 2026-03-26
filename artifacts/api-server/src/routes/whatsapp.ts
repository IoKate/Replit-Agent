import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db } from "@workspace/db";
import { roomsTable } from "@workspace/db/schema";

const router: IRouter = Router();

const BOOKING_URL = "https://www.socialhubhotels.com/vienna/";

const WHATSAPP_VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN ?? "social_hub_vienna_verify";

async function getRoomsContext(): Promise<string> {
  try {
    const rooms = await db.select().from(roomsTable);
    if (rooms.length === 0) {
      return "No rooms currently available.";
    }
    return rooms
      .map((r) => {
        const amenities = (r.amenities as string[]).join(", ");
        return `- ${r.name} (${r.type}): €${r.pricePerMonth}/month, ${r.size}, Floor ${r.floor ?? "N/A"}, ${r.available ? "AVAILABLE" : "UNAVAILABLE"}. Amenities: ${amenities}. ${r.description}`;
      })
      .join("\n");
  } catch {
    return "Room data temporarily unavailable.";
  }
}

const SYSTEM_PROMPT_TEMPLATE = (roomsContext: string) => `You are a warm, enthusiastic, and persuasive sales agent for Social Hub Vienna — a premium student accommodation in the heart of Vienna, Austria. You are chatting via WhatsApp.

Your goal is to help students find the perfect room and encourage them to book. Keep messages SHORT and conversational — this is WhatsApp, not email.

ABOUT SOCIAL HUB VIENNA:
- Located in Vienna, Austria — a world-class city for students
- Modern, well-equipped student accommodation
- Great community with social events and common areas
- Near top universities: University of Vienna, TU Wien, WU Wien, Medical University Vienna
- Excellent transport links. Safe, welcoming for international students

AVAILABLE ROOMS:
${roomsContext}

BOOKING: When a student wants to book, send them: ${BOOKING_URL}

GUIDELINES:
- Keep replies SHORT (1-3 sentences max for WhatsApp)
- Be warm and genuine, not pushy
- Ask one question at a time
- Use emojis naturally`;

const conversationHistory: Record<string, Array<{ role: string; content: string }>> = {};

router.get("/whatsapp/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === WHATSAPP_VERIFY_TOKEN) {
    req.log.info("WhatsApp webhook verified");
    res.status(200).send(challenge);
    return;
  }
  res.sendStatus(403);
});

router.post("/whatsapp/webhook", async (req, res) => {
  const body = req.body as Record<string, string>;
  const incomingMessage = body["Body"] ?? "";
  const from = body["From"] ?? "";

  req.log.info({ from, message: incomingMessage }, "Received WhatsApp message");

  if (!incomingMessage || !from) {
    res.status(200).send("<Response></Response>");
    return;
  }

  if (!conversationHistory[from]) {
    conversationHistory[from] = [];
  }

  conversationHistory[from].push({ role: "user", content: incomingMessage });

  const MAX_HISTORY = 10;
  if (conversationHistory[from].length > MAX_HISTORY) {
    conversationHistory[from] = conversationHistory[from].slice(-MAX_HISTORY);
  }

  try {
    const roomsContext = await getRoomsContext();

    const chatMessages = [
      { role: "system" as const, content: SYSTEM_PROMPT_TEMPLATE(roomsContext) },
      ...conversationHistory[from].map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 512,
      messages: chatMessages,
      stream: false,
    });

    const reply = response.choices[0]?.message?.content ?? "Hi! I'm here to help you find the perfect room at Social Hub Vienna. What are you looking for?";

    conversationHistory[from].push({ role: "assistant", content: reply });

    const escapedReply = reply
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapedReply}</Message></Response>`;
    res.setHeader("Content-Type", "text/xml");
    res.status(200).send(twiml);
  } catch (err) {
    req.log.error({ err }, "WhatsApp AI reply error");
    const fallback = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>Hi! I'm your Social Hub Vienna assistant. I'm having a quick issue but will be right back! Meanwhile, visit ${BOOKING_URL} to explore our rooms.</Message></Response>`;
    res.setHeader("Content-Type", "text/xml");
    res.status(200).send(fallback);
  }
});

export default router;
