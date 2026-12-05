import mongoose from "mongoose";

export const EVENT_TYPES = [
  "Birthday Party",
  "Corporate Gathering",
  "Anniversary",
  "Private Dining",
  "Other",
];
export const EVENT_STATUSES = ["Pending", "Approved", "Canceled"];

const eventSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    organizerName: {
      type: String,
      required: [true, "Organizer name is required"],
      trim: true,
    },
    organizerEmail: {
      type: String,
      required: [true, "Organizer email is required"],
      trim: true,
      lowercase: true,
    },
    eventType: {
      type: String,
      required: [true, "Event type is required"],
      enum: EVENT_TYPES,
    },
    date: {
      type: String,
      required: [true, "Event date is required (YYYY-MM-DD)"],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"],
    },
    time: {
      type: String,
      required: [true, "Event time is required (HH:MM)"],
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in 24-hour HH:MM format"],
    },
    guests: {
      type: Number,
      required: [true, "Number of guests is required"],
      min: [5, "Special events require at least 5 guests"],
      max: [100, "Event hall capacity is 100 guests"],
    },
    menuSelection: {
      type: [String],
      default: [],
    },
    additionalRequirements: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: "Pending",
    },
  },
  { timestamps: true }
);

export const Event = mongoose.model("Event", eventSchema);
