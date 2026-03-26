import { Router } from "express";
import { logger } from "../lib/logger";

const router = Router();

router.post("/contact", async (req, res) => {
  const { name, email, university, message } = req.body;
  if (!name || !email || !message) {
    return res.status(400).json({ error: "Name, email, and message are required." });
  }
  logger.info({ name, email, university, message }, "Contact form submission received");
  return res.json({ success: true });
});

export default router;
