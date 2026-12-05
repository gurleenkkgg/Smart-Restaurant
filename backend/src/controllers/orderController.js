import { MenuItem } from "../models/MenuItem.js";
import { ORDER_STATUSES, Order } from "../models/Order.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * Validate requested order items against live MenuItem records and compute total.
 */
async function buildValidatedOrderItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new AppError("Order must include at least one item.", 400);
  }

  const resolvedItems = [];
  let total = 0;

  for (const entry of rawItems) {
    const menuItemId = entry.menuItem || entry.menuItemId;
    const quantity = Number(entry.quantity);

    if (!menuItemId) {
      throw new AppError("Each order item must specify a menuItem ID.", 400);
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new AppError("Item quantity must be a positive integer.", 400);
    }

    const dbItem = await MenuItem.findById(menuItemId);
    if (!dbItem) {
      throw new AppError(`Menu item not found: ${menuItemId}`, 404);
    }
    if (!dbItem.available) {
      throw new AppError(`Menu item "${dbItem.name}" is currently unavailable.`, 400);
    }

    resolvedItems.push({
      menuItem: dbItem._id,
      name: dbItem.name,
      price: dbItem.price,
      quantity,
    });
    total += dbItem.price * quantity;
  }

  return {
    items: resolvedItems,
    total: Number(total.toFixed(2)),
  };
}

function ensureOrderAccess(req, order) {
  const isOwner = order.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new AppError("Forbidden: you can only access your own orders.", 403);
  }
}

/**
 * POST /api/orders
 */
export const createOrder = asyncHandler(async (req, res) => {
  const { items: rawItems, orderType = "pickup", deliveryAddress = "", notes = "" } = req.body;

  if (!["delivery", "pickup"].includes(orderType)) {
    throw new AppError("orderType must be either 'delivery' or 'pickup'.", 400);
  }
  if (orderType === "delivery" && !deliveryAddress.trim()) {
    throw new AppError("deliveryAddress is required for delivery orders.", 400);
  }

  const { items, total } = await buildValidatedOrderItems(rawItems);

  const order = await Order.create({
    user: req.user._id,
    items,
    total,
    orderType,
    deliveryAddress: deliveryAddress.trim(),
    notes: notes.trim(),
    status: "Pending",
  });

  res.status(201).json({
    success: true,
    message: "Order placed successfully.",
    data: order,
  });
});

/**
 * GET /api/orders
 * Customers see only their own orders; Admins see all orders.
 */
export const getOrders = asyncHandler(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { user: req.user._id };
  if (req.query.status) {
    filter.status = req.query.status;
  }

  const orders = await Order.find(filter)
    .populate("user", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: orders.length,
    data: orders,
  });
});

/**
 * GET /api/orders/:id
 */
export const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate("user", "name email");
  if (!order) {
    throw new AppError("Order not found.", 404);
  }
  ensureOrderAccess(req, order);

  res.status(200).json({ success: true, data: order });
});

/**
 * PUT /api/orders/:id
 * Allows adding/removing items or updating quantities while order is Pending or Preparing.
 */
export const updateOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError("Order not found.", 404);
  }
  ensureOrderAccess(req, order);

  if (
    req.user.role !== "admin" &&
    !["Pending", "Preparing"].includes(order.status)
  ) {
    throw new AppError(
      `Cannot modify an order with status "${order.status}".`,
      400
    );
  }

  const { items: rawItems, orderType, deliveryAddress, notes } = req.body;

  if (rawItems !== undefined) {
    const { items, total } = await buildValidatedOrderItems(rawItems);
    order.items = items;
    order.total = total;
  }
  if (orderType !== undefined) {
    if (!["delivery", "pickup"].includes(orderType)) {
      throw new AppError("orderType must be either 'delivery' or 'pickup'.", 400);
    }
    order.orderType = orderType;
  }
  if (deliveryAddress !== undefined) {
    order.deliveryAddress = deliveryAddress.trim();
  }
  if (order.orderType === "delivery" && !order.deliveryAddress) {
    throw new AppError("deliveryAddress is required for delivery orders.", 400);
  }
  if (notes !== undefined) {
    order.notes = notes.trim();
  }

  await order.save();
  res.status(200).json({
    success: true,
    message: "Order updated successfully.",
    data: order,
  });
});

/**
 * PATCH /api/orders/:id/status (Admin only)
 */
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status || !ORDER_STATUSES.includes(status)) {
    throw new AppError(
      `Invalid status. Must be one of: ${ORDER_STATUSES.join(", ")}`,
      400
    );
  }

  const order = await Order.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true }
  );
  if (!order) {
    throw new AppError("Order not found.", 404);
  }

  res.status(200).json({
    success: true,
    message: `Order status updated to ${status}.`,
    data: order,
  });
});

/**
 * DELETE /api/orders/:id
 */
export const deleteOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError("Order not found.", 404);
  }
  ensureOrderAccess(req, order);

  if (req.user.role !== "admin" && order.status !== "Pending") {
    throw new AppError("Customers can only cancel Pending orders.", 400);
  }

  await order.deleteOne();
  res.status(200).json({
    success: true,
    message: "Order deleted successfully.",
  });
});
