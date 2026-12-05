import { AppError } from "./AppError.js";

const CLOSED_MONTH_DAYS = new Set(["01-01", "12-25"]);
const OPEN_MINUTES = 11 * 60; // 11:00
const CLOSE_MINUTES = 22 * 60; // 22:00

/**
 * Parse "HH:MM" into minutes since midnight.
 */
export function timeToMinutes(timeStr) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr || "")) {
    throw new AppError("Time must be in 24-hour HH:MM format.", 400);
  }
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Validate booking date (not in the past, not a closed holiday) and operating hours.
 */
export function validateBookingDateTime(dateStr, timeStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) {
    throw new AppError("Date must be in YYYY-MM-DD format.", 400);
  }

  const requestedDate = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(requestedDate.getTime())) {
    throw new AppError("Invalid calendar date.", 400);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (requestedDate < today) {
    throw new AppError("Booking date cannot be in the past.", 400);
  }

  const monthDay = dateStr.slice(5);
  if (CLOSED_MONTH_DAYS.has(monthDay)) {
    throw new AppError(
      `The restaurant is closed on ${dateStr}. Please choose another date.`,
      400
    );
  }

  const minutes = timeToMinutes(timeStr);
  if (minutes < OPEN_MINUTES || minutes > CLOSE_MINUTES) {
    throw new AppError(
      "Bookings are only accepted during operating hours (11:00 to 22:00).",
      400
    );
  }

  return minutes;
}
