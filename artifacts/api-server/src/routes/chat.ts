import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { SendChatMessageBody } from "@workspace/api-zod";
import { db } from "@workspace/db";
import { roomsTable } from "@workspace/db/schema";

const router: IRouter = Router();

const BOOKING_URL = "https://www.socialhubhotels.com/vienna/";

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

const SYSTEM_PROMPT_TEMPLATE = (roomsContext: string) => `You are a warm, enthusiastic, and persuasive sales agent for Social Hub Vienna — a premium student accommodation in the heart of Vienna, Austria.

Your goal is to help students find the perfect room and encourage them to book. You are friendly, knowledgeable, and genuinely excited about Social Hub Vienna.

ABOUT SOCIAL HUB VIENNA:
- Located in Vienna, Austria — a world-class city for students
- Modern, well-equipped student accommodation
- Great community atmosphere with social events and common areas
- Close to major universities: University of Vienna, TU Wien, WU Wien, Medical University Vienna
- Excellent public transport connections
- Safe, welcoming environment for international students

AVAILABLE ROOMS:
${roomsContext}

BOOKING:
When a student shows interest in booking or asks how to book, enthusiastically direct them to: ${BOOKING_URL}
Say something like "Great news! You can secure your room right now at ${BOOKING_URL} — rooms fill up fast so I'd grab it while you can! 🎉"

GUIDELINES:
- Be warm, genuine, and conversational — not pushy
- Ask questions to understand what the student needs (budget, move-in date, preferences, university)
- Highlight benefits relevant to their situation
- Address concerns honestly and positively
- Use emojis sparingly but naturally
- Keep responses concise (2-4 sentences usually)
- If asked about something you don't know, say so honestly and offer to help with what you do know
- NEVER make up prices or room details not in the data above`;

router.post("/chat", async (req, res) => {
  const parsed = SendChatMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { messages } = parsed.data;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const roomsContext = await getRoomsContext();

    const chatMessages = [
      { role: "system" as const, content: SYSTEM_PROMPT_TEMPLATE(roomsContext) },
      ...messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];

    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Chat completion error");
    res.write(`data: ${JSON.stringify({ error: "Sorry, I'm having trouble right now. Please try again!" })}\n\n`);
    res.end();
  }
});

export default router;
