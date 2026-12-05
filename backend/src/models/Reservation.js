import mongoose from "mongoose";

export const RESERVATION_TYPES = ["Standard", "Window", "Patio", "Booth"];
export const RESERVATION_STATUSES = ["Pending", "Confirmed", "Canceled", "Completed"];

const reservationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    customerName: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
    },
    customerEmail: {
      type: String,
      required: [true, "Customer email is required"],
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    date: {
      type: String,
      required: [true, "Reservation date is required (YYYY-MM-DD)"],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"],
    },
    time: {
      type: String,
      required: [true, "Reservation time is required (HH:MM)"],
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in 24-hour HH:MM format"],
    },
    guests: {
      type: Number,
      required: [true, "Number of guests is required"],
      min: [1, "At least 1 guest is required"],
      max: [20, "Standard table reservations support up to 20 guests; use /api/events for larger groups"],
    },
    tableNumber: {
      type: Number,
      required: [true, "Table number is required"],
      min: [1, "Table number must be between 1 and 10"],
      max: [10, "Table number must be between 1 and 10"],
    },
    reservationType: {
      type: String,
      enum: RESERVATION_TYPES,
      default: "Standard",
    },
    specialRequests: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: RESERVATION_STATUSES,
      default: "Confirmed",
    },
  },
  { timestamps: true }
);

export const Reservation = mongoose.model("Reservation", reservationSchema);
