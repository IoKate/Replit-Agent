import { Router } from "express";
import { db } from "@workspace/db";
import { knowledgeDocuments } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { processKnowledgeDocument } from "../services/knowledgeProcessor";
import { ObjectStorageService } from "../lib/objectStorage";

const knowledgeRouter = Router();
const storageService = new ObjectStorageService();

knowledgeRouter.get("/knowledge", async (req, res) => {
  try {
    const docs = await db
      .select()
      .from(knowledgeDocuments)
      .orderBy(knowledgeDocuments.createdAt);
    res.json(docs);
  } catch (err) {
    req.log.error(err, "Failed to list knowledge documents");
    res.status(500).json({ error: "Failed to list knowledge documents" });
  }
});

knowledgeRouter.post("/knowledge", async (req, res) => {
  try {
    const { sourceType, sourceUrl, title, mimeType } = req.body as {
      sourceType?: string;
      sourceUrl?: string;
      title?: string;
      mimeType?: string;
    };

    if (!sourceType || !["url", "pdf", "image"].includes(sourceType)) {
      res.status(400).json({ error: "sourceType must be url, pdf, or image" });
      return;
    }
    if (!sourceUrl) {
      res.status(400).json({ error: "sourceUrl is required" });
      return;
    }

    const derivedTitle = title || sourceUrl;

    const [doc] = await db
      .insert(knowledgeDocuments)
      .values({
        title: derivedTitle,
        sourceType: sourceType as "url" | "pdf" | "image",
        sourceUrl,
        mimeType: mimeType ?? null,
        status: "pending",
      })
      .returning();

    res.status(201).json(doc);

    processKnowledgeDocument(doc.id).catch((err) => {
      req.log.error(err, `Background processing failed for knowledge doc ${doc.id}`);
    });
  } catch (err) {
    req.log.error(err, "Failed to create knowledge document");
    res.status(500).json({ error: "Failed to create knowledge document" });
  }
});

knowledgeRouter.delete("/knowledge/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    const [doc] = await db
      .select()
      .from(knowledgeDocuments)
      .where(eq(knowledgeDocuments.id, id));

    if (!doc) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    if (doc.sourceUrl && doc.sourceUrl.startsWith("/objects/")) {
      try {
        const file = await storageService.getObjectEntityFile(doc.sourceUrl);
        await file.delete();
      } catch {
        // ignore delete errors for missing files
      }
    }

    await db.delete(knowledgeDocuments).where(eq(knowledgeDocuments.id, id));

    res.status(204).send();
  } catch (err) {
    req.log.error(err, "Failed to delete knowledge document");
    res.status(500).json({ error: "Failed to delete knowledge document" });
  }
});

export default knowledgeRouter;
