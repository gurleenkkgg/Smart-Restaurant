import { EVENT_STATUSES, Event } from "../models/Event.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  timeToMinutes,
  validateBookingDateTime,
} from "../utils/bookingValidation.js";

const EVENT_WINDOW_MINUTES = 180;

function ensureEventAccess(req, eventDoc) {
  const isOwner = eventDoc.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new AppError("Forbidden: you can only access your own events.", 403);
  }
}

async function ensureEventSlotAvailable(date, time, excludeEventId = null) {
  const requestedMinutes = validateBookingDateTime(date, time);
  const query = {
    date,
    status: { $in: ["Pending", "Approved"] },
  };
  if (excludeEventId) query._id = { $ne: excludeEventId };

  const sameDayEvents = await Event.find(query);
  const conflict = sameDayEvents.find(
    (ev) => Math.abs(timeToMinutes(ev.time) - requestedMinutes) < EVENT_WINDOW_MINUTES
  );

  if (conflict) {
    throw new AppError(
      `Event space is already reserved around ${time} on ${date}.`,
      409
    );
  }
}

/**
 * POST /api/events
 */
export const createEvent = asyncHandler(async (req, res) => {
  const {
    organizerName = req.user.name,
    organizerEmail = req.user.email,
    eventType,
    date,
    time,
    guests,
    menuSelection = [],
    additionalRequirements = "",
  } = req.body;

  if (!eventType || !date || !time || guests === undefined) {
    throw new AppError("eventType, date, time, and guests are required.", 400);
  }

  await ensureEventSlotAvailable(date, time);

  const eventDoc = await Event.create({
    user: req.user._id,
    organizerName,
    organizerEmail,
    eventType,
    date,
    time,
    guests: Number(guests),
    menuSelection: Array.isArray(menuSelection) ? menuSelection : [],
    additionalRequirements,
    status: "Pending",
  });

  res.status(201).json({
    success: true,
    message: "Special event reservation submitted.",
    data: eventDoc,
  });
});

/**
 * GET /api/events
 */
export const getEvents = asyncHandler(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const events = await Event.find(filter)
    .populate("user", "name email")
    .sort({ date: 1, time: 1 });

  res.status(200).json({
    success: true,
    count: events.length,
    data: events,
  });
});

/**
 * GET /api/events/:id
 */
export const getEventById = asyncHandler(async (req, res) => {
  const eventDoc = await Event.findById(req.params.id).populate("user", "name email");
  if (!eventDoc) {
    throw new AppError("Event not found.", 404);
  }
  ensureEventAccess(req, eventDoc);

  res.status(200).json({ success: true, data: eventDoc });
});

/**
 * PUT /api/events/:id
 */
export const updateEvent = asyncHandler(async (req, res) => {
  const eventDoc = await Event.findById(req.params.id);
  if (!eventDoc) {
    throw new AppError("Event not found.", 404);
  }
  ensureEventAccess(req, eventDoc);

  const nextDate = req.body.date ?? eventDoc.date;
  const nextTime = req.body.time ?? eventDoc.time;
  if (req.body.date !== undefined || req.body.time !== undefined) {
    await ensureEventSlotAvailable(nextDate, nextTime, eventDoc._id);
  }

  const fields = [
    "eventType",
    "date",
    "time",
    "guests",
    "menuSelection",
    "additionalRequirements",
  ];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      eventDoc[field] = req.body[field];
    }
  }

  await eventDoc.save();
  res.status(200).json({
    success: true,
    message: "Event updated successfully.",
    data: eventDoc,
  });
});

/**
 * PATCH /api/events/:id/status (Admin only)
 */
export const updateEventStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status || !EVENT_STATUSES.includes(status)) {
    throw new AppError(
      `Invalid status. Must be one of: ${EVENT_STATUSES.join(", ")}`,
      400
    );
  }

  const eventDoc = await Event.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true }
  );
  if (!eventDoc) {
    throw new AppError("Event not found.", 404);
  }

  res.status(200).json({
    success: true,
    message: `Event status updated to ${status}.`,
    data: eventDoc,
  });
});

/**
 * DELETE /api/events/:id
 */
export const deleteEvent = asyncHandler(async (req, res) => {
  const eventDoc = await Event.findById(req.params.id);
  if (!eventDoc) {
    throw new AppError("Event not found.", 404);
  }
  ensureEventAccess(req, eventDoc);

  await eventDoc.deleteOne();
  res.status(200).json({
    success: true,
    message: "Event deleted successfully.",
  });
});
