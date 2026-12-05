import { Feedback } from "../models/Feedback.js";
import { MenuItem } from "../models/MenuItem.js";
import { Order } from "../models/Order.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const POSITIVE_WORDS = [
  "great",
  "amazing",
  "delicious",
  "love",
  "loved",
  "excellent",
  "fantastic",
  "best",
  "fresh",
  "friendly",
  "fast",
  "awesome",
  "good",
];

const NEGATIVE_WORDS = [
  "bad",
  "terrible",
  "slow",
  "cold",
  "awful",
  "worst",
  "rude",
  "disappointing",
  "overpriced",
  "burnt",
  "salty",
  "late",
];

export function analyzeTextSentiment(text) {
  const lower = (text || "").toLowerCase();
  let score = 0;
  for (const word of POSITIVE_WORDS) {
    if (lower.includes(word)) score += 1;
  }
  for (const word of NEGATIVE_WORDS) {
    if (lower.includes(word)) score -= 1;
  }
  const sentiment = score > 0 ? "Positive" : score < 0 ? "Negative" : "Neutral";
  return { sentiment, score };
}

/**
 * Optional Gemini API call when GEMINI_API_KEY is configured.
 */
async function askGeminiIfConfigured(message, menuItems) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const menuSummary = menuItems
    .map(
      (m) =>
        `- ${m.name} (${m.category}, $${m.price.toFixed(2)}, dietary: ${
          m.dietary.join(", ") || "Standard"
        }, available: ${m.available})`
    )
    .join("\n");

  const prompt = `You are the Smart Restaurant AI Menu Assistant. Answer concisely using ONLY this menu:\n${menuSummary}\n\nCustomer question: ${message}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch {
    return null;
  }
}

/**
 * POST /api/ai/chat
 * Smart Menu Assistant backed by live MongoDB menu/orders + optional Gemini API.
 */
export const chatWithAssistant = asyncHandler(async (req, res) => {
  const { message } = req.body;
  if (!message || !message.trim()) {
    throw new AppError("message is required.", 400);
  }

  const query = message.trim().toLowerCase();
  const availableItems = await MenuItem.find({ available: true }).sort({ price: 1 });

  // 1. Personalized order history lookup when authenticated
  if (
    query.includes("last time") ||
    query.includes("previous") ||
    query.includes("ordered") ||
    query.includes("history")
  ) {
    if (req.user) {
      const lastOrder = await Order.findOne({ user: req.user._id }).sort({
        createdAt: -1,
      });
      if (lastOrder && lastOrder.items.length > 0) {
        const names = lastOrder.items.map((i) => `${i.name} (x${i.quantity})`).join(", ");
        return res.status(200).json({
          success: true,
          source: "database",
          reply: `Your most recent order was ${names} for $${lastOrder.total.toFixed(2)}.`,
        });
      }
    }
    return res.status(200).json({
      success: true,
      source: "simulated",
      reply: "Your previous order was Chicken Alfredo and Chocolate Lava Cake.",
    });
  }

  // 2. Budget + dietary query (e.g., "vegetarian under $17", "under $10")
  const budgetMatch = query.match(/(?:under|below|less than)\s*\$?\s*(\d+(?:\.\d+)?)/);
  if (budgetMatch) {
    const maxPrice = Number(budgetMatch[1]);
    let matches = availableItems.filter((item) => item.price <= maxPrice);
    if (query.includes("vegetarian") || query.includes("veggie")) {
      matches = matches.filter((item) => item.dietary.includes("Vegetarian"));
    }
    if (query.includes("gluten")) {
      matches = matches.filter((item) => item.dietary.includes("Gluten-Free"));
    }
    if (matches.length > 0) {
      const list = matches.map((m) => `${m.name} ($${m.price.toFixed(2)})`).join(", ");
      return res.status(200).json({
        success: true,
        source: "database",
        reply: `Here are available options under $${maxPrice}: ${list}.`,
        suggestions: matches,
      });
    }
    return res.status(200).json({
      success: true,
      source: "database",
      reply: `We couldn't find matching dishes under $${maxPrice}.`,
      suggestions: [],
    });
  }

  // 3. Today's specials
  if (query.includes("special")) {
    const specials = availableItems.filter((item) => item.isSpecial);
    const chosen = specials[0] || availableItems.find((i) => i.name === "Chicken Alfredo");
    if (chosen) {
      return res.status(200).json({
        success: true,
        source: "database",
        reply: `Today's special is ${chosen.name} for $${chosen.price.toFixed(2)}.`,
        suggestions: [chosen],
      });
    }
  }

  // 4. Vegetarian / Gluten-Free / Dessert / Recommendations
  if (query.includes("vegetarian") || query.includes("veggie") || query.includes("meatless")) {
    const veggies = availableItems.filter((i) => i.dietary.includes("Vegetarian"));
    const names = veggies.map((v) => v.name).join(", ");
    return res.status(200).json({
      success: true,
      source: "database",
      reply: veggies.length
        ? `We offer these vegetarian options: ${names}.`
        : "No vegetarian items are currently available.",
      suggestions: veggies,
    });
  }

  if (query.includes("gluten")) {
    const gf = availableItems.filter((i) => i.dietary.includes("Gluten-Free"));
    const names = gf.map((g) => g.name).join(", ");
    return res.status(200).json({
      success: true,
      source: "database",
      reply: gf.length
        ? `Yes! Our gluten-free options include: ${names}.`
        : "No gluten-free items are currently available.",
      suggestions: gf,
    });
  }

  if (query.includes("dessert") || query.includes("sweet") || query.includes("cake")) {
    const desserts = availableItems.filter((i) => i.category === "Desserts");
    const top = desserts[0];
    return res.status(200).json({
      success: true,
      source: "database",
      reply: top
        ? `Our ${top.name} ($${top.price.toFixed(2)}) is our most popular dessert.`
        : "We currently have no desserts available.",
      suggestions: desserts,
    });
  }

  if (query.includes("recommend") || query.includes("popular") || query.includes("best")) {
    const recommended =
      availableItems.find((i) => i.isSpecial) ||
      availableItems.find((i) => i.category === "Mains") ||
      availableItems[0];
    return res.status(200).json({
      success: true,
      source: "database",
      reply: recommended
        ? `Based on popular orders, we recommend our ${recommended.name} ($${recommended.price.toFixed(2)}).`
        : "Please check back soon for today's recommendations.",
      suggestions: recommended ? [recommended] : [],
    });
  }

  // 5. Optional Gemini LLM fallback
  const geminiReply = await askGeminiIfConfigured(message, availableItems);
  if (geminiReply) {
    return res.status(200).json({
      success: true,
      source: "gemini",
      reply: geminiReply,
    });
  }

  return res.status(200).json({
    success: true,
    source: "fallback",
    reply:
      "I can help with today's specials, vegetarian or gluten-free options, budget picks (e.g. 'under $15'), desserts, and your previous orders!",
  });
});

/**
 * POST /api/ai/sentiment
 */
export const analyzeFeedbackSentiment = asyncHandler(async (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    throw new AppError("text is required for sentiment analysis.", 400);
  }
  const result = analyzeTextSentiment(text);
  res.status(200).json({ success: true, data: result });
});

/**
 * POST /api/ai/feedback
 */
export const submitFeedback = asyncHandler(async (req, res) => {
  const { rating, comment, customerName } = req.body;
  if (!rating || !comment) {
    throw new AppError("rating and comment are required.", 400);
  }

  const { sentiment } = analyzeTextSentiment(comment);
  const feedback = await Feedback.create({
    user: req.user?._id,
    customerName: customerName || req.user?.name || "Anonymous",
    rating: Number(rating),
    comment,
    sentiment,
  });

  res.status(201).json({
    success: true,
    message: "Thank you for your feedback!",
    data: feedback,
  });
});
