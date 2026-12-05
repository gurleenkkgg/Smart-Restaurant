import { Router } from "express";
import {
  cancelReservation,
  createReservation,
  getReservationById,
  getReservations,
  updateReservation,
  updateReservationStatus,
} from "../controllers/reservationController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.route("/").get(getReservations).post(createReservation);
router.route("/:id").get(getReservationById).put(updateReservation);
router.patch("/:id/cancel", cancelReservation);
router.patch("/:id/status", authorize("admin"), updateReservationStatus);

export default router;
