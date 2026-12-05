import {
  RESERVATION_STATUSES,
  Reservation,
} from "../models/Reservation.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  timeToMinutes,
  validateBookingDateTime,
} from "../utils/bookingValidation.js";

const TOTAL_TABLES = 10;
const RESERVATION_WINDOW_MINUTES = 120;

function ensureReservationAccess(req, reservation) {
  const isOwner = reservation.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new AppError(
      "Forbidden: you can only access your own reservations.",
      403
    );
  }
}

/**
 * Find an available table or verify that the requested table has no conflicting booking.
 */
async function resolveAvailableTable({
  date,
  time,
  requestedTable,
  excludeReservationId = null,
}) {
  const requestedMinutes = validateBookingDateTime(date, time);

  const query = {
    date,
    status: { $in: ["Pending", "Confirmed"] },
  };
  if (excludeReservationId) {
    query._id = { $ne: excludeReservationId };
  }

  const sameDayBookings = await Reservation.find(query);
  const conflictingTables = new Set(
    sameDayBookings
      .filter(
        (b) =>
          Math.abs(timeToMinutes(b.time) - requestedMinutes) <
          RESERVATION_WINDOW_MINUTES
      )
      .map((b) => b.tableNumber)
  );

  if (requestedTable !== undefined && requestedTable !== null) {
    const tableNum = Number(requestedTable);
    if (!Number.isInteger(tableNum) || tableNum < 1 || tableNum > TOTAL_TABLES) {
      throw new AppError(
        `tableNumber must be an integer between 1 and ${TOTAL_TABLES}.`,
        400
      );
    }
    if (conflictingTables.has(tableNum)) {
      throw new AppError(
        `Table ${tableNum} is already booked around ${time} on ${date}.`,
        409
      );
    }
    return tableNum;
  }

  for (let t = 1; t <= TOTAL_TABLES; t += 1) {
    if (!conflictingTables.has(t)) return t;
  }

  throw new AppError(
    `No tables are available around ${time} on ${date}. Please choose another time.`,
    409
  );
}

/**
 * POST /api/reservations
 */
export const createReservation = asyncHandler(async (req, res) => {
  const {
    customerName = req.user.name,
    customerEmail = req.user.email,
    phone = req.user.phone || "",
    date,
    time,
    guests,
    tableNumber,
    reservationType = "Standard",
    specialRequests = "",
  } = req.body;

  if (!date || !time || guests === undefined) {
    throw new AppError("date, time, and guests are required.", 400);
  }

  const resolvedTable = await resolveAvailableTable({
    date,
    time,
    requestedTable: tableNumber,
  });

  const reservation = await Reservation.create({
    user: req.user._id,
    customerName,
    customerEmail,
    phone,
    date,
    time,
    guests: Number(guests),
    tableNumber: resolvedTable,
    reservationType,
    specialRequests,
    status: "Confirmed",
  });

  res.status(201).json({
    success: true,
    message: `Table ${resolvedTable} reserved for ${date} at ${time}.`,
    data: reservation,
  });
});

/**
 * GET /api/reservations
 */
export const getReservations = asyncHandler(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) filter.date = req.query.date;

  const reservations = await Reservation.find(filter)
    .populate("user", "name email")
    .sort({ date: 1, time: 1 });

  res.status(200).json({
    success: true,
    count: reservations.length,
    data: reservations,
  });
});

/**
 * GET /api/reservations/:id
 */
export const getReservationById = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id).populate(
    "user",
    "name email"
  );
  if (!reservation) {
    throw new AppError("Reservation not found.", 404);
  }
  ensureReservationAccess(req, reservation);

  res.status(200).json({ success: true, data: reservation });
});

/**
 * PUT /api/reservations/:id
 */
export const updateReservation = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) {
    throw new AppError("Reservation not found.", 404);
  }
  ensureReservationAccess(req, reservation);

  if (reservation.status === "Canceled") {
    throw new AppError("Cannot modify a canceled reservation.", 400);
  }

  const nextDate = req.body.date ?? reservation.date;
  const nextTime = req.body.time ?? reservation.time;
  const nextTable = req.body.tableNumber ?? reservation.tableNumber;

  const resolvedTable = await resolveAvailableTable({
    date: nextDate,
    time: nextTime,
    requestedTable: nextTable,
    excludeReservationId: reservation._id,
  });

  reservation.date = nextDate;
  reservation.time = nextTime;
  reservation.tableNumber = resolvedTable;
  if (req.body.guests !== undefined) reservation.guests = Number(req.body.guests);
  if (req.body.reservationType !== undefined) {
    reservation.reservationType = req.body.reservationType;
  }
  if (req.body.specialRequests !== undefined) {
    reservation.specialRequests = req.body.specialRequests;
  }
  if (req.body.phone !== undefined) {
    reservation.phone = req.body.phone;
  }

  await reservation.save();
  res.status(200).json({
    success: true,
    message: "Reservation updated successfully.",
    data: reservation,
  });
});

/**
 * PATCH /api/reservations/:id/cancel
 */
export const cancelReservation = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) {
    throw new AppError("Reservation not found.", 404);
  }
  ensureReservationAccess(req, reservation);

  reservation.status = "Canceled";
  await reservation.save();

  res.status(200).json({
    success: true,
    message: "Reservation canceled.",
    data: reservation,
  });
});

/**
 * PATCH /api/reservations/:id/status (Admin only)
 */
export const updateReservationStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status || !RESERVATION_STATUSES.includes(status)) {
    throw new AppError(
      `Invalid status. Must be one of: ${RESERVATION_STATUSES.join(", ")}`,
      400
    );
  }

  const reservation = await Reservation.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true }
  );
  if (!reservation) {
    throw new AppError("Reservation not found.", 404);
  }

  res.status(200).json({
    success: true,
    message: `Reservation status updated to ${status}.`,
    data: reservation,
  });
});
