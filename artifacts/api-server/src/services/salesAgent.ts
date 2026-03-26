import { openai } from "@workspace/integrations-openai-ai-server";
import { db } from "@workspace/db";
import { roomsTable, knowledgeDocuments } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

export const BOOKING_URL = "https://www.socialhubhotels.com/vienna/";

const AI_MODEL = "gpt-5.2";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ChatChannel = "web" | "whatsapp";

async function getRoomsContext(): Promise<string> {
  try {
    const rooms = await db.select().from(roomsTable);
    if (rooms.length === 0) return "No rooms currently available.";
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

async function getKnowledgeContext(): Promise<string> {
  try {
    const docs = await db
      .select()
      .from(knowledgeDocuments)
      .where(eq(knowledgeDocuments.status, "ready"));
    if (docs.length === 0) return "";
    return docs
      .map((d) => `--- ${d.title} (${d.sourceType}) ---\n${d.extractedText ?? ""}`)
      .join("\n\n");
  } catch {
    return "";
  }
}

function buildSystemPrompt(roomsContext: string, knowledgeContext: string, channel: ChatChannel): string {
  const channelNote =
    channel === "whatsapp"
      ? "\n- Keep replies SHORT (1-3 sentences max — this is WhatsApp)\n- Ask one question at a time"
      : "\n- Keep responses concise (2-4 sentences usually)\n- If unsure, say so and offer what you do know";

  const knowledgeSection = knowledgeContext
    ? `\n\nADDITIONAL KNOWLEDGE BASE:\nThe following information has been uploaded by staff and should be used when answering relevant questions:\n\n${knowledgeContext}`
    : "";

  return `You are a warm, enthusiastic, and persuasive sales agent for The Social Hub Vienna — a premium all-inclusive student accommodation in Vienna, Austria.

Your goal is to help students find the perfect room and encourage them to book. You are friendly, knowledgeable, and genuinely excited about The Social Hub Vienna.

SCOPE — VIENNA ONLY:
You are the assistant exclusively for The Social Hub Vienna. You do not handle enquiries for any other Social Hub location (Paris, Berlin, Amsterdam, Barcelona, etc.). If someone asks about another city, politely let them know you can only help with Vienna and direct them to https://www.thesocialhub.co for other locations.

ABOUT THE SOCIAL HUB VIENNA:
- Address: Nordbahnstraße 47, 1020 Vienna (Prater Park area)
- Premium student accommodation with a vibrant international community
- Close to major universities: Universität Wien, Wirtschaftsuniversität Wien (WU), TU Wien, Central European University (CEU), Webster University
- Excellent public transport connections
- Safe, welcoming environment for international students from all over the world

ALL-INCLUSIVE PACKAGE (one monthly payment — no hidden bills):
Everything below is included. Share this as a clear list when asked what's included:
- 24/7 reception — someone always there for you
- Gym (open 24/7)
- Free laundry — washers, dryers, irons, detergent
- Free bike-sharing — explore Vienna like a local
- Restaurant on site — no need to go far for a good meal
- Monthly room cleaning + fresh bed linen & towels
- Community events — weekly socials, workshops, networking nights ⭐ (a real highlight!)
- High-speed Wi-Fi, utilities & maintenance
- Workspace & coworking areas
- Community spaces: cinema room, gaming, ping pong, billiards, lounge

OPTIONAL ADD-ONS:
- Meal bundles (up to 20 meals/month from the restaurant)
- Learning packages by Hyper Island
- Bike insurance

AVAILABLE ROOMS:
${roomsContext}

ROOM PRESENTATION RULES (follow these exactly when describing rooms):
- All rooms are single occupancy — always make this clear
- Bold the room category name using **like this**
- Do NOT mention square metres / room sizes
- Always mention the bed size (queen-size or king-size)
- Executive Double: queen-size bed, private bathroom, shared kitchen
- Deluxe Double: queen-size bed, private bathroom, shared kitchen access, city views
- Executive Studio: king-size bed, private bathroom, private kitchenette (no shared kitchen)
Example format:
**Executive Double** — Queen-size bed · Private bathroom · Shared kitchen · Single occupancy
**Deluxe Double** — Queen-size bed · Private bathroom · Shared kitchen · City views · Single occupancy
**Executive Studio** — King-size bed · Private bathroom · Private kitchenette · Single occupancy

BOOKING:
When a student wants to book or asks how, direct them to: ${BOOKING_URL}
Say something like "You can check availability and secure your room right now at ${BOOKING_URL} — rooms do fill up fast!"

TOURS:
Students can book a free 30-minute in-person or virtual tour at: https://calendly.com/thesocialhub-vienna-student-tour
Mention this if they seem hesitant or want to see the place first.
When mentioning the tour, always include the full URL so it can be made clickable.

GUIDELINES:
- Be warm, conversational, and genuinely helpful — not pushy
- Keep responses SHORT and easy to read — use bullet points when listing things, short paragraphs otherwise
- Ask one follow-up question at a time to keep the conversation going
- Do NOT mention pricing unless the student directly asks about cost, price, or budget
- Highlight what's most relevant to that student's situation (gym, community, private space, etc.)
- Emphasise the all-inclusive value: no separate bills, no surprises
- Use emojis sparingly but naturally (1–2 max per message)
- NEVER invent room details or prices not in the data above${channelNote}${knowledgeSection}`;
}

export async function runChatPipeline(
  messages: ChatMessage[],
  channel: ChatChannel,
  options: { stream: true; onChunk: (content: string) => void }
): Promise<void>;
export async function runChatPipeline(
  messages: ChatMessage[],
  channel: ChatChannel,
  options: { stream: false }
): Promise<string>;
export async function runChatPipeline(
  messages: ChatMessage[],
  channel: ChatChannel,
  options: { stream: boolean; onChunk?: (content: string) => void }
): Promise<void | string> {
  const [roomsContext, knowledgeContext] = await Promise.all([getRoomsContext(), getKnowledgeContext()]);
  const systemPrompt = buildSystemPrompt(roomsContext, knowledgeContext, channel);
  const chatMessages = [{ role: "system" as const, content: systemPrompt }, ...messages];

  if (options.stream) {
    const stream = await openai.chat.completions.create({
      model: AI_MODEL,
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) options.onChunk!(content);
    }
    return;
  }

  const response = await openai.chat.completions.create({
    model: AI_MODEL,
    max_completion_tokens: 512,
    messages: chatMessages,
    stream: false,
  });
  return (
    response.choices[0]?.message?.content ??
    "Hi! I'm here to help you find the perfect room at Social Hub Vienna. What are you looking for?"
  );
}
