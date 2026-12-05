import { Event } from "../models/Event.js";
import { Feedback } from "../models/Feedback.js";
import { MenuItem } from "../models/MenuItem.js";
import { Order } from "../models/Order.js";
import { Reservation } from "../models/Reservation.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * GET /api/admin/dashboard
 * Return aggregated operational metrics and analytics for administrators.
 */
export const getDashboardStats = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    totalMenuItems,
    availableMenuItems,
    totalOrders,
    totalReservations,
    totalEvents,
    revenueAgg,
    ordersByStatus,
    popularItems,
    feedbackList,
    recentOrders,
    upcomingReservations,
    pendingEvents,
  ] = await Promise.all([
    User.countDocuments(),
    MenuItem.countDocuments(),
    MenuItem.countDocuments({ available: true }),
    Order.countDocuments(),
    Reservation.countDocuments(),
    Event.countDocuments(),
    Order.aggregate([
      { $match: { status: { $ne: "Canceled" } } },
      { $group: { _id: null, totalRevenue: { $sum: "$total" } } },
    ]),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: { $ne: "Canceled" } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.name",
          totalOrdered: { $sum: "$items.quantity" },
          revenue: {
            $sum: { $multiply: ["$items.price", "$items.quantity"] },
          },
        },
      },
      { $sort: { totalOrdered: -1 } },
      { $limit: 5 },
    ]),
    Feedback.find().sort({ createdAt: -1 }).limit(20),
    Order.find().populate("user", "name email").sort({ createdAt: -1 }).limit(5),
    Reservation.find({ status: { $in: ["Pending", "Confirmed"] } })
      .sort({ date: 1, time: 1 })
      .limit(5),
    Event.find({ status: "Pending" }).sort({ date: 1, time: 1 }).limit(5),
  ]);

  const sentimentCounts = { Positive: 0, Neutral: 0, Negative: 0 };
  let ratingSum = 0;
  for (const fb of feedbackList) {
    sentimentCounts[fb.sentiment] = (sentimentCounts[fb.sentiment] || 0) + 1;
    ratingSum += fb.rating;
  }

  res.status(200).json({
    success: true,
    data: {
      counts: {
        totalUsers,
        totalMenuItems,
        availableMenuItems,
        totalOrders,
        totalReservations,
        totalEvents,
      },
      totalRevenue: Number((revenueAgg[0]?.totalRevenue || 0).toFixed(2)),
      ordersByStatus,
      popularItems,
      feedbackSummary: {
        totalReviews: feedbackList.length,
        averageRating: feedbackList.length
          ? Number((ratingSum / feedbackList.length).toFixed(2))
          : 0,
        sentimentCounts,
      },
      recentOrders,
      upcomingReservations,
      pendingEvents,
    },
  });
});
