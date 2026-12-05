# Smart Restaurant Management System — Backend (Assignment 2)

Node.js, Express, and MongoDB (Mongoose) RESTful API for the **Smart Restaurant Management System** (`SODV2201`).

## Features
- **Authentication & Session Management**: JWT tokens + `httpOnly` session cookies (`POST /api/auth/register`, `login`, `logout`, `GET /api/auth/me`).
- **Role-Based Access Control (RBAC)**: Customers access only their own profile, orders, reservations, and events; Admins manage menu items, order statuses, bookings, users, and analytics.
- **Menu Management**: Full CRUD, real-time availability toggle, and filtering by category, dietary tags, price range, and search query.
- **Order Management**: Server-side price & availability validation, item/quantity updates, and status workflow (`Pending` -> `Preparing` -> `Ready` -> `Delivered` | `Canceled`).
- **Reservation & Event Validation**: Enforces operating hours (`11:00–22:00`), blocks past dates & closed holidays, and prevents double-booking of tables (2-hour window) and event space (3-hour window).
- **Admin Dashboard API**: Aggregated revenue, order status breakdown, top popular dishes, upcoming bookings, and feedback sentiment summary.
- **AI Menu Assistant & Sentiment Analysis**: Live MongoDB-backed menu/order assistant (`POST /api/ai/chat`), optional Gemini API integration (`GEMINI_API_KEY`), and customer review sentiment analysis (`POST /api/ai/sentiment`, `POST /api/ai/feedback`).

## Setup & Running
1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Set `MONGODB_URI` (local MongoDB or MongoDB Atlas) and `JWT_SECRET`.
3. Seed initial menu, admin, and customer accounts:
   ```bash
   npm run seed
   ```
   - Admin: `admin@smartrestaurant.com` / `Password123!`
   - Customer: `customer@smartrestaurant.com` / `Password123!`
4. Start the server:
   ```bash
   npm run dev
   ```
5. Run automated integration tests (uses `mongodb-memory-server`, no external DB required):
   ```bash
   npm test
   ```
