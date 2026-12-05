import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function ensureOwnerOrAdmin(req, targetUserId) {
  const isOwner = req.user._id.toString() === targetUserId;
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new AppError("Forbidden: you can only access your own account.", 403);
  }
}

/**
 * GET /api/users (Admin only)
 */
export const getAllUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.status(200).json({
    success: true,
    count: users.length,
    data: users,
  });
});

/**
 * GET /api/users/:id (Owner or Admin)
 */
export const getUserById = asyncHandler(async (req, res) => {
  ensureOwnerOrAdmin(req, req.params.id);

  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  res.status(200).json({
    success: true,
    data: user,
  });
});

/**
 * PUT /api/users/:id (Owner or Admin)
 */
export const updateUser = asyncHandler(async (req, res) => {
  ensureOwnerOrAdmin(req, req.params.id);

  const user = await User.findById(req.params.id).select("+password");
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  const { name, phone, address, dietaryPreferences, password, role } = req.body;

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (address !== undefined) user.address = address;
  if (dietaryPreferences !== undefined) {
    if (!Array.isArray(dietaryPreferences)) {
      throw new AppError("dietaryPreferences must be an array of strings.", 400);
    }
    user.dietaryPreferences = dietaryPreferences;
  }
  if (password !== undefined) {
    user.password = password;
  }
  if (role !== undefined) {
    if (req.user.role !== "admin") {
      throw new AppError("Only administrators can change user roles.", 403);
    }
    user.role = role;
  }

  await user.save();
  const updated = await User.findById(user._id);

  res.status(200).json({
    success: true,
    message: "User updated successfully.",
    data: updated,
  });
});

/**
 * DELETE /api/users/:id (Owner or Admin)
 */
export const deleteUser = asyncHandler(async (req, res) => {
  ensureOwnerOrAdmin(req, req.params.id);

  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  res.status(200).json({
    success: true,
    message: "User deleted successfully.",
  });
});
