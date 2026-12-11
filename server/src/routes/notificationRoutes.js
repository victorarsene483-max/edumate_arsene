import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  listNotifications,
  createNotification,
  importNotification,
  markRead,
  markAllRead,
  deleteNotification,
} from "../controllers/notificationController.js";

const router = express.Router();

router.use(authMiddleware);
router.get("/", listNotifications);
router.post("/", createNotification);
router.post("/import", importNotification);
router.post("/read-all", markAllRead);
router.patch("/:id/read", markRead);
router.delete("/:id", deleteNotification);

export default router;