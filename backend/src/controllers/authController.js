import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  clearSessionCookie,
  setSessionCookie,
  signToken,
} from "../middleware/auth.js";

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    address: user.address,
    dietaryPreferences: user.dietaryPreferences,
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/auth/register
 * Register a new customer account and start a session.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, address, dietaryPreferences } = req.body;

  if (!name || !email || !password) {
    throw new AppError("Name, email, and password are required.", 400);
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409);
  }

  const user = await User.create({
    name,
    email,
    password,
    role: "customer",
    phone,
    address,
    dietaryPreferences: Array.isArray(dietaryPreferences) ? dietaryPreferences : [],
  });

  const token = signToken(user);
  setSessionCookie(res, token);

  res.status(201).json({
    success: true,
    message: "Account registered successfully.",
    token,
    user: sanitizeUser(user),
  });
});

/**
 * POST /api/auth/login
 * Authenticate user and set persistent session cookie + JWT.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError("Email and password are required.", 400);
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
    "+password"
  );
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError("Invalid email or password.", 401);
  }

  const token = signToken(user);
  setSessionCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Login successful.",
    token,
    user: sanitizeUser(user),
  });
});

/**
 * POST /api/auth/logout
 * Clear the active session cookie.
 */
export const logout = asyncHandler(async (_req, res) => {
  clearSessionCookie(res);
  res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
});

/**
 * GET /api/auth/me
 * Return the currently authenticated user's profile.
 */
export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
});
