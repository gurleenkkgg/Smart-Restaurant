import { Router } from "express";
import {
  analyzeFeedbackSentiment,
  chatWithAssistant,
  submitFeedback,
} from "../controllers/aiController.js";
import { optionalAuth } from "../middleware/auth.js";

const router = Router();

router.post("/chat", optionalAuth, chatWithAssistant);
router.post("/sentiment", analyzeFeedbackSentiment);
router.post("/feedback", optionalAuth, submitFeedback);

export default router;
