import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";
import { User } from "../src/models/User.js";

let mongoServer;
let adminToken;
let customerToken;
let customerId;
let otherCustomerToken;
let menuItemId;
let unavailableItemId;
let orderId;
let reservationId;
let eventId;

// Future date guaranteed to not be 12-25 or 01-01
const futureDate = "2027-06-15";

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  await User.create({
    name: "Admin User",
    email: "admin@test.com",
    password: "Password123!",
    role: "admin",
  });
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Smart Restaurant Backend API (SODV2201 Assignment 2)", () => {
  it("GET /api/health returns 200", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  it("registers, logs in, and maintains session via cookie & JWT", async () => {
    const regRes = await request(app).post("/api/auth/register").send({
      name: "Alice Customer",
      email: "alice@test.com",
      password: "Password123!",
      dietaryPreferences: ["Vegetarian"],
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.user.role, "customer");
    customerToken = regRes.body.token;
    customerId = regRes.body.user.id;

    // Duplicate registration should fail with 409
    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Alice Duplicate",
      email: "alice@test.com",
      password: "Password123!",
    });
    assert.equal(dupRes.status, 409);

    // Second customer for ownership isolation tests
    const otherRes = await request(app).post("/api/auth/register").send({
      name: "Bob Customer",
      email: "bob@test.com",
      password: "Password123!",
    });
    assert.equal(otherRes.status, 201);
    otherCustomerToken = otherRes.body.token;

    // Admin login & session cookie check
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@test.com",
      password: "Password123!",
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.token;
    const cookies = adminLogin.headers["set-cookie"];
    assert.ok(Array.isArray(cookies) && cookies.some((c) => c.startsWith("token=")));

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", cookies);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.email, "admin@test.com");
  });

  it("enforces role-based access on /api/users and /api/menu", async () => {
    const usersAsCustomer = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${customerToken}`);
    assert.equal(usersAsCustomer.status, 403);

    const usersAsAdmin = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(usersAsAdmin.status, 200);
    assert.equal(usersAsAdmin.body.count, 3);

    // Customer cannot view another customer's profile
    const otherProfile = await request(app)
      .get(`/api/users/${customerId}`)
      .set("Authorization", `Bearer ${otherCustomerToken}`);
    assert.equal(otherProfile.status, 403);
  });

  it("supports Menu CRUD, validation, and filtering", async () => {
    // Negative price rejected
    const badPrice = await request(app)
      .post("/api/menu")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Invalid Dish",
        category: "Mains",
        description: "Test",
        ingredients: "Test",
        price: -5,
      });
    assert.equal(badPrice.status, 400);

    const createMain = await request(app)
      .post("/api/menu")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Chicken Alfredo",
        category: "Mains",
        description: "Creamy parmesan fettuccine with grilled chicken.",
        ingredients: "Pasta, chicken, cream, parmesan",
        price: 18.99,
        dietary: [],
        isSpecial: true,
      });
    assert.equal(createMain.status, 201);
    menuItemId = createMain.body.data._id;

    const createVeg = await request(app)
      .post("/api/menu")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Garden Fresh Salad",
        category: "Starters",
        description: "Fresh greens and balsamic vinaigrette.",
        ingredients: "Lettuce, tomatoes, cucumber",
        price: 9.5,
        dietary: ["Vegetarian", "Gluten-Free"],
        available: false,
      });
    assert.equal(createVeg.status, 201);
    unavailableItemId = createVeg.body.data._id;

    // Filter by category
    const filtered = await request(app).get("/api/menu?category=Mains");
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.count, 1);
    assert.equal(filtered.body.data[0].name, "Chicken Alfredo");
  });

  it("creates, updates, and validates Orders with ownership & status", async () => {
    // Reject unavailable menu item
    const unavailRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        items: [{ menuItem: unavailableItemId, quantity: 1 }],
        orderType: "pickup",
      });
    assert.equal(unavailRes.status, 400);

    // Reject delivery without address
    const noAddrRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        items: [{ menuItem: menuItemId, quantity: 1 }],
        orderType: "delivery",
      });
    assert.equal(noAddrRes.status, 400);

    // Create valid order
    const orderRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        items: [{ menuItem: menuItemId, quantity: 2 }],
        orderType: "pickup",
      });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.data.total, 37.98);
    orderId = orderRes.body.data._id;

    // Other customer cannot view Alice's order
    const forbiddenOrder = await request(app)
      .get(`/api/orders/${orderId}`)
      .set("Authorization", `Bearer ${otherCustomerToken}`);
    assert.equal(forbiddenOrder.status, 403);

    // Alice updates quantity
    const updateQty = await request(app)
      .put(`/api/orders/${orderId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ items: [{ menuItem: menuItemId, quantity: 1 }] });
    assert.equal(updateQty.status, 200);
    assert.equal(updateQty.body.data.total, 18.99);

    // Admin updates status
    const statusRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "Preparing" });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.status, "Preparing");
  });

  it("validates Reservations and prevents double booking", async () => {
    // Past date rejected
    const pastRes = await request(app)
      .post("/api/reservations")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        date: "2020-01-10",
        time: "18:00",
        guests: 2,
        tableNumber: 3,
      });
    assert.equal(pastRes.status, 400);

    // Outside operating hours rejected
    const lateRes = await request(app)
      .post("/api/reservations")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        date: futureDate,
        time: "23:30",
        guests: 2,
        tableNumber: 3,
      });
    assert.equal(lateRes.status, 400);

    // Valid reservation on Table 3 at 18:00
    const res1 = await request(app)
      .post("/api/reservations")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        date: futureDate,
        time: "18:00",
        guests: 4,
        tableNumber: 3,
        reservationType: "Window",
      });
    assert.equal(res1.status, 201);
    reservationId = res1.body.data._id;

    // Double booking Table 3 at 19:00 (within 2h window) rejected with 409
    const doubleBook = await request(app)
      .post("/api/reservations")
      .set("Authorization", `Bearer ${otherCustomerToken}`)
      .send({
        date: futureDate,
        time: "19:00",
        guests: 2,
        tableNumber: 3,
      });
    assert.equal(doubleBook.status, 409);

    // Cancel reservation
    const cancelRes = await request(app)
      .patch(`/api/reservations/${reservationId}/cancel`)
      .set("Authorization", `Bearer ${customerToken}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, "Canceled");
  });

  it("supports Special Events and prevents event double booking", async () => {
    const ev1 = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        eventType: "Birthday Party",
        date: futureDate,
        time: "17:00",
        guests: 25,
        menuSelection: ["Chicken Alfredo"],
        additionalRequirements: "Projector and birthday cake",
      });
    assert.equal(ev1.status, 201);
    eventId = ev1.body.data._id;

    const evConflict = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${otherCustomerToken}`)
      .send({
        eventType: "Corporate Gathering",
        date: futureDate,
        time: "18:30",
        guests: 30,
      });
    assert.equal(evConflict.status, 409);

    const approveEv = await request(app)
      .patch(`/api/events/${eventId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "Approved" });
    assert.equal(approveEv.status, 200);
    assert.equal(approveEv.body.data.status, "Approved");
  });

  it("provides Admin Dashboard analytics and AI Assistant + Sentiment", async () => {
    const fbRes = await request(app)
      .post("/api/ai/feedback")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        rating: 5,
        comment: "Delicious pasta and friendly service!",
      });
    assert.equal(fbRes.status, 201);
    assert.equal(fbRes.body.data.sentiment, "Positive");

    const aiSpecial = await request(app)
      .post("/api/ai/chat")
      .send({ message: "What are today's specials?" });
    assert.equal(aiSpecial.status, 200);
    assert.match(aiSpecial.body.reply, /Chicken Alfredo/);

    const aiHistory = await request(app)
      .post("/api/ai/chat")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ message: "What did I order last time?" });
    assert.equal(aiHistory.status, 200);
    assert.match(aiHistory.body.reply, /Chicken Alfredo/);

    const dashRes = await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.totalRevenue, 18.99);
    assert.equal(dashRes.body.data.counts.totalOrders, 1);
    assert.equal(dashRes.body.data.feedbackSummary.sentimentCounts.Positive, 1);
  });
});
