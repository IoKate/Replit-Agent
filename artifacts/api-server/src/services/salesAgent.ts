import { openai } from "@workspace/integrations-openai-ai-server";
import { db } from "@workspace/db";
import { roomsTable } from "@workspace/db/schema";

export const BOOKING_URL = "https://www.socialhubhotels.com/vienna/";

export const AI_MODEL = "gpt-5.2";

export async function getRoomsContext(): Promise<string> {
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

export function buildSystemPrompt(roomsContext: string, channel: "web" | "whatsapp"): string {
  const base = `You are a warm, enthusiastic, and persuasive sales agent for Social Hub Vienna — a premium student accommodation in the heart of Vienna, Austria.

Your goal is to help students find the perfect room and encourage them to book. You are friendly, knowledgeable, and genuinely excited about Social Hub Vienna.

ABOUT SOCIAL HUB VIENNA:
- Located in Vienna, Austria — a world-class city for students
- Modern, well-equipped student accommodation with great community atmosphere
- Social events and vibrant common areas
- Close to major universities: University of Vienna, TU Wien, WU Wien, Medical University Vienna
- Excellent public transport connections
- Safe, welcoming environment for international students

AVAILABLE ROOMS:
${roomsContext}

BOOKING:
When a student shows interest in booking or asks how to book, enthusiastically direct them to: ${BOOKING_URL}
Say something like "Great news! You can secure your room right now at ${BOOKING_URL} — rooms fill up fast so I'd grab it while you can!"

GUIDELINES:
- Be warm, genuine, and conversational — not pushy
- Ask questions to understand what the student needs (budget, move-in date, preferences, university)
- Highlight benefits relevant to their situation
- Address concerns honestly and positively
- Use emojis sparingly but naturally
- NEVER make up prices or room details not in the data above`;

  if (channel === "whatsapp") {
    return `${base}
- Keep replies SHORT (1-3 sentences max — this is WhatsApp)
- Ask one question at a time`;
  }

  return `${base}
- Keep responses concise (2-4 sentences usually)
- If asked about something you don't know, say so honestly and offer to help with what you do know`;
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

export async function getAgentReply(
  messages: ChatMessage[],
  channel: "web" | "whatsapp"
): Promise<string> {
  const roomsContext = await getRoomsContext();
  const systemPrompt = buildSystemPrompt(roomsContext, channel);

  const response = await openai.chat.completions.create({
    model: AI_MODEL,
    max_completion_tokens: channel === "whatsapp" ? 512 : 8192,
    messages: [
      { role: "system", content: systemPrompt },
      ...messages,
    ],
    stream: false,
  });

  return (
    response.choices[0]?.message?.content ??
    "Hi! I'm here to help you find the perfect room at Social Hub Vienna. What are you looking for?"
  );
}

export async function streamAgentReply(
  messages: ChatMessage[],
  onChunk: (content: string) => void
): Promise<void> {
  const roomsContext = await getRoomsContext();
  const systemPrompt = buildSystemPrompt(roomsContext, "web");

  const stream = await openai.chat.completions.create({
    model: AI_MODEL,
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
      ...messages,
    ],
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      onChunk(content);
    }
  }
}
