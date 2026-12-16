import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { Feedback } from "../models/Feedback.js";
import { MenuItem } from "../models/MenuItem.js";
import { Order } from "../models/Order.js";
import { User } from "../models/User.js";

dotenv.config();

const initialMenuItems = [
  {
    name: "Crispy Garlic Bruschetta",
    category: "Starters",
    description:
      "Toasted sourdough topped with diced tomatoes, fresh basil, garlic, and olive oil.",
    ingredients: "Sourdough bread, tomatoes, basil, garlic, olive oil",
    price: 8.99,
    dietary: ["Vegetarian"],
    available: true,
    isSpecial: false,
  },
  {
    name: "Garden Fresh Salad",
    category: "Starters",
    description: "Mixed greens, cherry tomatoes, cucumber, and balsamic vinaigrette.",
    ingredients: "Lettuce, cherry tomatoes, cucumber, red onion, balsamic dressing",
    price: 9.5,
    dietary: ["Vegetarian", "Gluten-Free"],
    available: true,
    isSpecial: false,
  },
  {
    name: "Chicken Alfredo",
    category: "Mains",
    description:
      "Creamy parmesan fettuccine topped with grilled seasoned chicken breast.",
    ingredients:
      "Fettuccine pasta, chicken breast, heavy cream, parmesan cheese, garlic",
    price: 18.99,
    dietary: [],
    available: true,
    isSpecial: true,
  },
  {
    name: "Vegetable Primavera Pasta",
    category: "Mains",
    description:
      "Gluten-free penne tossed with roasted seasonal vegetables and herb olive oil.",
    ingredients:
      "Gluten-free penne, zucchini, bell peppers, broccoli, olive oil, herbs",
    price: 16.49,
    dietary: ["Vegetarian", "Gluten-Free"],
    available: true,
    isSpecial: false,
  },
  {
    name: "Margherita Pizza",
    category: "Mains",
    description:
      "Classic stone-baked crust with marinara, fresh mozzarella, and basil leaves.",
    ingredients: "Pizza dough, tomato sauce, mozzarella cheese, fresh basil",
    price: 15.99,
    dietary: ["Vegetarian"],
    available: true,
    isSpecial: false,
  },
  {
    name: "Chocolate Lava Cake",
    category: "Desserts",
    description:
      "Warm chocolate cake with a gooey molten center, served with vanilla ice cream.",
    ingredients: "Dark chocolate, butter, eggs, sugar, flour, vanilla ice cream",
    price: 8.49,
    dietary: ["Vegetarian"],
    available: true,
    isSpecial: false,
  },
  {
    name: "Fresh Mango Lemonade",
    category: "Beverages",
    description: "House-squeezed lemonade blended with sweet mango puree.",
    ingredients: "Lemon juice, mango puree, cane sugar, water, ice",
    price: 4.99,
    dietary: ["Vegetarian", "Gluten-Free"],
    available: true,
    isSpecial: false,
  },
  {
    name: "Iced Caramel Latte",
    category: "Beverages",
    description: "Chilled espresso poured over milk and caramel drizzle.",
    ingredients: "Espresso, milk, caramel syrup, ice",
    price: 5.49,
    dietary: ["Vegetarian", "Gluten-Free"],
    available: true,
    isSpecial: false,
  },
];

/**
 * Seed demo menu items, users, order, and feedback if the database is empty.
 */
export async function seedIfEmpty() {
  const existingMenuCount = await MenuItem.countDocuments();
  let insertedMenu = [];
  if (existingMenuCount === 0) {
    insertedMenu = await MenuItem.insertMany(initialMenuItems);
  } else {
    insertedMenu = await MenuItem.find();
  }

  let admin = await User.findOne({ email: "admin@smartrestaurant.com" });
  if (!admin) {
    admin = await User.create({
      name: "Restaurant Admin",
      email: "admin@smartrestaurant.com",
      password: "Password123!",
      role: "admin",
      phone: "403-555-0100",
    });
  }

  let customer = await User.findOne({ email: "customer@smartrestaurant.com" });
  if (!customer) {
    customer = await User.create({
      name: "Alex Rivera",
      email: "customer@smartrestaurant.com",
      password: "Password123!",
      role: "customer",
      phone: "403-555-0199",
      address: "123 Main St, Calgary, AB",
      dietaryPreferences: ["Vegetarian"],
    });
  }

  const existingOrders = await Order.countDocuments();
  if (existingOrders === 0 && insertedMenu.length > 0) {
    const alfredo = insertedMenu.find((m) => m.name === "Chicken Alfredo") || insertedMenu[0];
    const lavaCake = insertedMenu.find((m) => m.name === "Chocolate Lava Cake") || insertedMenu[0];
    await Order.create({
      user: customer._id,
      items: [
        { menuItem: alfredo._id, name: alfredo.name, price: alfredo.price, quantity: 1 },
        { menuItem: lavaCake._id, name: lavaCake.name, price: lavaCake.price, quantity: 1 },
      ],
      total: Number((alfredo.price + lavaCake.price).toFixed(2)),
      orderType: "pickup",
      status: "Delivered",
    });
  }

  const existingFeedback = await Feedback.countDocuments();
  if (existingFeedback === 0) {
    await Feedback.create([
      {
        user: customer._id,
        customerName: customer.name,
        rating: 5,
        comment: "Amazing Chicken Alfredo and super fresh Chocolate Lava Cake!",
        sentiment: "Positive",
      },
    ]);
  }
}

async function seedDatabase() {
  await connectDB();
  await MenuItem.deleteMany({});
  await seedIfEmpty();
  console.log("Database seeded successfully.");
  await mongoose.disconnect();
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  seedDatabase().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
