import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chatRouter from "./chat";
import roomsRouter from "./rooms";
import whatsappRouter from "./whatsapp";
import storageRouter from "./storage";
import knowledgeRouter from "./knowledge";

const router: IRouter = Router();

router.use(healthRouter);
router.use(chatRouter);
router.use(roomsRouter);
router.use(whatsappRouter);
router.use(storageRouter);
router.use(knowledgeRouter);

export default router;
