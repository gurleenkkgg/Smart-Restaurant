import { MenuItem } from "../models/MenuItem.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * GET /api/menu
 * Public: list menu items with optional category, dietary, price, availability, and search filters.
 */
export const getMenuItems = asyncHandler(async (req, res) => {
  const { category, dietary, available, minPrice, maxPrice, search, isSpecial } =
    req.query;
  const filter = {};

  if (category && category !== "All") {
    filter.category = category;
  }
  if (dietary && dietary !== "All") {
    filter.dietary = { $in: [dietary] };
  }
  if (available !== undefined) {
    filter.available = available === "true";
  }
  if (isSpecial !== undefined) {
    filter.isSpecial = isSpecial === "true";
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) {
      const min = Number(minPrice);
      if (Number.isNaN(min) || min < 0) throw new AppError("Invalid minPrice filter.", 400);
      filter.price.$gte = min;
    }
    if (maxPrice !== undefined) {
      const max = Number(maxPrice);
      if (Number.isNaN(max) || max < 0) throw new AppError("Invalid maxPrice filter.", 400);
      filter.price.$lte = max;
    }
  }
  if (search) {
    const regex = new RegExp(search.trim(), "i");
    filter.$or = [{ name: regex }, { description: regex }, { ingredients: regex }];
  }

  const items = await MenuItem.find(filter).sort({ category: 1, name: 1 });
  res.status(200).json({
    success: true,
    count: items.length,
    data: items,
  });
});

/**
 * GET /api/menu/:id
 */
export const getMenuItemById = asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.id);
  if (!item) {
    throw new AppError("Menu item not found.", 404);
  }
  res.status(200).json({ success: true, data: item });
});

/**
 * POST /api/menu (Admin only)
 */
export const createMenuItem = asyncHandler(async (req, res) => {
  const { name, category, description, ingredients, price, dietary, available, isSpecial } =
    req.body;

  if (!name || !category || !description || !ingredients || price === undefined) {
    throw new AppError(
      "name, category, description, ingredients, and price are required.",
      400
    );
  }
  if (typeof price !== "number" || Number.isNaN(price) || price <= 0) {
    throw new AppError("Price must be a positive number.", 400);
  }

  const item = await MenuItem.create({
    name,
    category,
    description,
    ingredients,
    price,
    dietary: Array.isArray(dietary) ? dietary : [],
    available: available !== undefined ? Boolean(available) : true,
    isSpecial: Boolean(isSpecial),
  });

  res.status(201).json({
    success: true,
    message: "Menu item created successfully.",
    data: item,
  });
});

/**
 * PUT /api/menu/:id (Admin only)
 */
export const updateMenuItem = asyncHandler(async (req, res) => {
  if (req.body.price !== undefined) {
    const price = Number(req.body.price);
    if (Number.isNaN(price) || price <= 0) {
      throw new AppError("Price must be a positive number.", 400);
    }
  }

  const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!item) {
    throw new AppError("Menu item not found.", 404);
  }

  res.status(200).json({
    success: true,
    message: "Menu item updated successfully.",
    data: item,
  });
});

/**
 * PATCH /api/menu/:id/availability (Admin only)
 */
export const toggleMenuItemAvailability = asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.id);
  if (!item) {
    throw new AppError("Menu item not found.", 404);
  }

  item.available =
    req.body.available !== undefined ? Boolean(req.body.available) : !item.available;
  await item.save();

  res.status(200).json({
    success: true,
    message: `Menu item marked as ${item.available ? "available" : "unavailable"}.`,
    data: item,
  });
});

/**
 * DELETE /api/menu/:id (Admin only)
 */
export const deleteMenuItem = asyncHandler(async (req, res) => {
  const item = await MenuItem.findByIdAndDelete(req.params.id);
  if (!item) {
    throw new AppError("Menu item not found.", 404);
  }
  res.status(200).json({
    success: true,
    message: "Menu item deleted successfully.",
  });
});
