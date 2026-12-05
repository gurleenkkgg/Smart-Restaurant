import { Router } from "express";
import {
  createMenuItem,
  deleteMenuItem,
  getMenuItemById,
  getMenuItems,
  toggleMenuItemAvailability,
  updateMenuItem,
} from "../controllers/menuController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = Router();

router.get("/", getMenuItems);
router.get("/:id", getMenuItemById);

router.post("/", protect, authorize("admin"), createMenuItem);
router.put("/:id", protect, authorize("admin"), updateMenuItem);
router.patch("/:id/availability", protect, authorize("admin"), toggleMenuItemAvailability);
router.delete("/:id", protect, authorize("admin"), deleteMenuItem);

export default router;
