import { Router } from "express";
import {
  createEvent,
  deleteEvent,
  getEventById,
  getEvents,
  updateEvent,
  updateEventStatus,
} from "../controllers/eventController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.route("/").get(getEvents).post(createEvent);
router.route("/:id").get(getEventById).put(updateEvent).delete(deleteEvent);
router.patch("/:id/status", authorize("admin"), updateEventStatus);

export default router;
