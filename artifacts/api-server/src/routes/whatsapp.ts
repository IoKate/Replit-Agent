import { Router, type IRouter, type Request } from "express";
import twilio from "twilio";
import { getAgentReply, BOOKING_URL } from "../services/salesAgent.js";

const router: IRouter = Router();

const WHATSAPP_VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN ?? "social_hub_vienna_verify";
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;

const conversationHistory: Record<string, Array<{ role: "user" | "assistant"; content: string }>> = {};

function verifyTwilioSignature(req: Request): boolean {
  if (!TWILIO_AUTH_TOKEN) {
    if (process.env.NODE_ENV === "production") {
      req.log.error("TWILIO_AUTH_TOKEN is not set in production — rejecting WhatsApp webhook request");
      return false;
    }
    req.log.warn("TWILIO_AUTH_TOKEN not set — skipping signature verification in development");
    return true;
  }

  const signature = req.headers["x-twilio-signature"] as string | undefined;
  if (!signature) return false;

  const url = `${req.protocol}://${req.get("host")}${req.originalUrl}`;
  return twilio.validateRequest(TWILIO_AUTH_TOKEN, signature, url, req.body as Record<string, string>);
}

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
  if (!verifyTwilioSignature(req)) {
    req.log.warn("Invalid Twilio signature — rejecting WhatsApp webhook request");
    res.sendStatus(403);
    return;
  }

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
    const reply = await getAgentReply(conversationHistory[from], "whatsapp");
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
