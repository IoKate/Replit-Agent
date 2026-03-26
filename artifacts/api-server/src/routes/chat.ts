import { Router, type IRouter } from "express";
import { SendChatMessageBody } from "@workspace/api-zod";
import { runChatPipeline } from "../services/salesAgent.js";

const router: IRouter = Router();

router.post("/chat", async (req, res) => {
  const parsed = SendChatMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const messages = parsed.data.messages.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    await runChatPipeline(messages, "web", {
      stream: true,
      onChunk: (content) => {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      },
    });
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Chat completion error");
    res.write(`data: ${JSON.stringify({ error: "Sorry, I'm having trouble right now. Please try again!" })}\n\n`);
    res.end();
  }
});

export default router;
