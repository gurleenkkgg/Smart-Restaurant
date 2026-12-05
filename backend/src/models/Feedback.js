import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    customerName: {
      type: String,
      trim: true,
      default: "Anonymous",
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: [true, "Rating (1-5) is required"],
    },
    comment: {
      type: String,
      required: [true, "Feedback comment is required"],
      trim: true,
    },
    sentiment: {
      type: String,
      enum: ["Positive", "Neutral", "Negative"],
      default: "Neutral",
    },
  },
  { timestamps: true }
);

export const Feedback = mongoose.model("Feedback", feedbackSchema);
