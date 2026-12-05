import { Router } from "express";
import {
  createOrder,
  deleteOrder,
  getOrderById,
  getOrders,
  updateOrder,
  updateOrderStatus,
} from "../controllers/orderController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.route("/").get(getOrders).post(createOrder);
router.route("/:id").get(getOrderById).put(updateOrder).delete(deleteOrder);
router.patch("/:id/status", authorize("admin"), updateOrderStatus);

export default router;
