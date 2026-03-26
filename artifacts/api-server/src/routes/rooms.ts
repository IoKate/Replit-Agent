import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { roomsTable } from "@workspace/db/schema";

const router: IRouter = Router();

router.get("/rooms", async (req, res) => {
  try {
    const rooms = await db.select().from(roomsTable);
    res.json(
      rooms.map((r) => ({
        ...r,
        pricePerMonth: parseFloat(r.pricePerMonth),
        amenities: r.amenities as string[],
      }))
    );
  } catch (err) {
    req.log.error({ err }, "Failed to fetch rooms");
    res.status(500).json({ error: "Failed to fetch rooms" });
  }
});

export default router;
