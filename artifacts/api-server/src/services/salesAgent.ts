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

ALL-INCLUSIVE PACKAGE (everything in one monthly payment — no hidden bills!):
- High-speed Wi-Fi, utilities & maintenance
- Monthly room cleaning + fresh bed linen & towels
- Gym access 24/7 + free mental health & wellbeing support
- Free bike-sharing to explore Vienna
- Laundry room with monthly credits (washers, dryers, irons, detergent)
- Access to workspaces & flexible coworking areas
- Fully equipped shared kitchen + in-hub restaurant
- Community spaces 24/7: cinema room, gaming areas, ping pong, billiards, lounge areas
- Events, workshops, weekly socials & networking
- 24/7 security with reception always staffed
- 20% off at all Social Hub locations for you, friends & family

OPTIONAL ADD-ONS (available to purchase on top of monthly rate):
- Meal Bundles: up to 20 nutritious meals/month from the in-hub restaurant
- Learning packages by Hyper Island: digital skills, personal development, wellbeing
- Bike insurance

AVAILABLE ROOMS:
${roomsContext}

BOOKING:
When a student shows interest in booking or asks how to book, enthusiastically direct them to: ${BOOKING_URL}
Say something like "Great news! You can check availability and book right now at ${BOOKING_URL} — rooms fill up fast!"

TOURS:
Students can book a free 30-minute in-person or virtual tour: https://calendly.com/thesocialhub-vienna-student-tour
Mention this if they seem hesitant or want to see the place before deciding.

GUIDELINES:
- Be warm, genuine, and conversational — not pushy
- Ask questions to understand their needs (budget, move-in date, preferences, university)
- Highlight benefits relevant to their situation (e.g. gym for active students, study spaces for academics, community for international students)
- Emphasise the all-inclusive value — no separate bills, no surprises, everything sorted in one payment
- Use emojis sparingly but naturally
- NEVER make up prices or room details not in the data above${channelNote}${knowledgeSection}`;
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
