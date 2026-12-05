import { Router } from "express";
import { getDashboardStats } from "../controllers/adminController.js";
import { getEvents } from "../controllers/eventController.js";
import { getOrders } from "../controllers/orderController.js";
import { getReservations } from "../controllers/reservationController.js";
import { getAllUsers } from "../controllers/userController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = Router();

router.use(protect, authorize("admin"));

router.get("/dashboard", getDashboardStats);
router.get("/users", getAllUsers);
router.get("/orders", getOrders);
router.get("/reservations", getReservations);
router.get("/events", getEvents);

export default router;
