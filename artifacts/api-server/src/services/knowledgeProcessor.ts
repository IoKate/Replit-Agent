import { db } from "@workspace/db";
import { knowledgeDocuments } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";
import { ObjectStorageService } from "../lib/objectStorage";

const storageService = new ObjectStorageService();

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "metadata.google.internal",
]);

const PRIVATE_IP_RANGES = [
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^100\.(6[4-9]|[7-9]\d|1([01]\d|2[0-7]))\./,
  /^fc00:/i,
  /^fd[0-9a-f]{2}:/i,
  /^fe80:/i,
];

function isBlockedHost(hostname: string): boolean {
  if (BLOCKED_HOSTNAMES.has(hostname.toLowerCase())) return true;
  for (const pattern of PRIVATE_IP_RANGES) {
    if (pattern.test(hostname)) return true;
  }
  return false;
}

function validateFetchUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error(`Only http and https URLs are allowed`);
  }

  if (isBlockedHost(parsed.hostname)) {
    throw new Error(`Fetching from internal/private hosts is not allowed`);
  }

  return parsed;
}

async function fetchUrlText(url: string): Promise<string> {
  const parsed = validateFetchUrl(url);

  const response = await fetch(parsed.toString(), {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; KnowledgeBot/1.0)" },
    signal: AbortSignal.timeout(15000),
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`);

  const finalUrl = response.url;
  if (finalUrl && finalUrl !== url) {
    try {
      validateFetchUrl(finalUrl);
    } catch {
      throw new Error(`Redirect target is not allowed: ${finalUrl}`);
    }
  }

  const html = await response.text();
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 50000);
}

async function extractPdfText(objectPath: string): Promise<string> {
  const file = await storageService.getObjectEntityFile(objectPath);
  const [buffer] = await file.download();
  const pdfParse = (await import("pdf-parse")).default;
  const result = await pdfParse(buffer);
  return result.text.trim().slice(0, 50000);
}

async function describeImageWithVision(objectPath: string, mimeType?: string | null): Promise<string> {
  const file = await storageService.getObjectEntityFile(objectPath);
  const [buffer] = await file.download();
  const base64 = buffer.toString("base64");

  const resolvedMime = mimeType && mimeType.startsWith("image/")
    ? mimeType
    : "image/jpeg";

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    max_completion_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:${resolvedMime};base64,${base64}` },
          },
          {
            type: "text",
            text: "Please describe this image in detail. Include all text visible, key visual elements, layout, and any relevant information for a student accommodation knowledge base.",
          },
        ],
      },
    ],
  });

  return response.choices[0]?.message?.content ?? "No description generated.";
}

export async function processKnowledgeDocument(id: number): Promise<void> {
  const [doc] = await db
    .select()
    .from(knowledgeDocuments)
    .where(eq(knowledgeDocuments.id, id));

  if (!doc) throw new Error(`Knowledge document ${id} not found`);

  await db
    .update(knowledgeDocuments)
    .set({ status: "processing" })
    .where(eq(knowledgeDocuments.id, id));

  try {
    let extractedText = "";

    if (doc.sourceType === "url" && doc.sourceUrl) {
      extractedText = await fetchUrlText(doc.sourceUrl);
    } else if (doc.sourceType === "pdf" && doc.sourceUrl) {
      extractedText = await extractPdfText(doc.sourceUrl);
    } else if (doc.sourceType === "image" && doc.sourceUrl) {
      extractedText = await describeImageWithVision(doc.sourceUrl, doc.mimeType);
    } else {
      throw new Error(`Invalid sourceType or missing sourceUrl for document ${id}`);
    }

    await db
      .update(knowledgeDocuments)
      .set({ extractedText, status: "ready" })
      .where(eq(knowledgeDocuments.id, id));
  } catch (err) {
    await db
      .update(knowledgeDocuments)
      .set({ status: "error" })
      .where(eq(knowledgeDocuments.id, id));
    throw err;
  }
}
