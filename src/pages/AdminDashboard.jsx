import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RestaurantContext } from "../context/RestaurantContext";

export default function AdminDashboard() {
  const {
    currentUser,
    menuItems,
    createMenuItem,
    toggleMenuAvailability,
    deleteMenuItem,
    orders,
    updateOrderStatus,
    reservations,
    updateReservationStatus,
    events,
    updateEventStatus,
    fetchAdminDashboard,
    fetchUserRecords,
    t,
  } = useContext(RestaurantContext);

  const [dashboard, setDashboard] = useState(null);
  const [adminError, setAdminError] = useState("");

  // Add Menu Item form
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Mains");
  const [description, setDescription] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [price, setPrice] = useState("");
  const [dietary, setDietary] = useState("");
  const [isSpecial, setIsSpecial] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (currentUser?.role !== "admin") return;
    try {
      const [stats] = await Promise.all([
        fetchAdminDashboard(),
        fetchUserRecords(),
      ]);
      setDashboard(stats);
    } catch (err) {
      setAdminError(err.message || "Failed to load admin analytics.");
    }
  }, [currentUser, fetchAdminDashboard, fetchUserRecords]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!currentUser || currentUser.role !== "admin") {
    return (
      <div className="page-container">
        <h2>{t("adminTitle")}</h2>
        <p className="error-text">
          Administrator access required. Please{" "}
          <Link to="/profile">sign in with an admin account</Link>.
        </p>
      </div>
    );
  }

  const handleAddDish = async (e) => {
    e.preventDefault();
    setAdminError("");
    if (!name.trim() || !price) return;

    try {
      await createMenuItem({
        name,
        category,
        description: description || "Freshly prepared house dish.",
        ingredients: ingredients || "Chef's selected ingredients",
        price: parseFloat(price),
        dietary: dietary
          ? dietary
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean)
          : [],
        available: true,
        isSpecial,
      });
      setName("");
      setDescription("");
      setIngredients("");
      setPrice("");
      setDietary("");
      setIsSpecial(false);
      await loadAdminData();
    } catch (err) {
      setAdminError(err.message || "Failed to add menu item.");
    }
  };

  const handleToggleAvailability = async (id) => {
    try {
      await toggleMenuAvailability(id);
      await loadAdminData();
    } catch (err) {
      setAdminError(err.message);
    }
  };

  const handleDeleteMenuItem = async (id) => {
    try {
      await deleteMenuItem(id);
      await loadAdminData();
    } catch (err) {
      setAdminError(err.message);
    }
  };

  const handleOrderStatus = async (id, status) => {
    try {
      await updateOrderStatus(id, status);
      await loadAdminData();
    } catch (err) {
      setAdminError(err.message);
    }
  };

  const handleReservationStatus = async (id, status) => {
    try {
      await updateReservationStatus(id, status);
      await loadAdminData();
    } catch (err) {
      setAdminError(err.message);
    }
  };

  const handleEventStatus = async (id, status) => {
    try {
      await updateEventStatus(id, status);
      await loadAdminData();
    } catch (err) {
      setAdminError(err.message);
    }
  };

  const totalRevenue =
    dashboard?.totalRevenue ??
    orders.reduce((sum, o) => sum + (o.status !== "Canceled" ? o.total : 0), 0);

  return (
    <div className="page-container">
      <h2>{t("adminTitle")}</h2>
      {adminError && <p className="error-text">{adminError}</p>}

      {/* Analytics Summary */}
      <div className="analytics-grid">
        <div className="stat-box">
          <h4>Menu Items</h4>
          <p>{dashboard?.counts?.totalMenuItems ?? menuItems.length}</p>
        </div>
        <div className="stat-box">
          <h4>Total Orders</h4>
          <p>{dashboard?.counts?.totalOrders ?? orders.length}</p>
        </div>
        <div className="stat-box">
          <h4>Total Revenue</h4>
          <p>${Number(totalRevenue).toFixed(2)}</p>
        </div>
        <div className="stat-box">
          <h4>Reservations & Events</h4>
          <p>
            {(dashboard?.counts?.totalReservations ?? reservations.length) +
              (dashboard?.counts?.totalEvents ?? events.length)}
          </p>
        </div>
      </div>

      {/* Popular Items & Feedback Sentiment */}
      {dashboard && (
        <div className="checkout-layout" style={{ marginBottom: "2rem" }}>
          <div className="order-card" style={{ display: "block" }}>
            <h4>Top Popular Dishes</h4>
            {dashboard.popularItems?.length === 0 ? (
              <p>No order data yet.</p>
            ) : (
              <ul>
                {dashboard.popularItems.map((p) => (
                  <li key={p._id}>
                    <strong>{p._id}</strong> — {p.totalOrdered} ordered ($
                    {Number(p.revenue).toFixed(2)})
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="order-card" style={{ display: "block" }}>
            <h4>Customer Feedback Sentiment (AI)</h4>
            <p>
              Reviews: <strong>{dashboard.feedbackSummary?.totalReviews || 0}</strong> | Avg
              Rating: <strong>{dashboard.feedbackSummary?.averageRating || 0} / 5</strong>
            </p>
            <p>
              Positive: {dashboard.feedbackSummary?.sentimentCounts?.Positive || 0} | Neutral:{" "}
              {dashboard.feedbackSummary?.sentimentCounts?.Neutral || 0} | Negative:{" "}
              {dashboard.feedbackSummary?.sentimentCounts?.Negative || 0}
            </p>
          </div>
        </div>
      )}

      {/* Add Menu Item Form */}
      <form
        onSubmit={handleAddDish}
        className="checkout-form"
        style={{ marginBottom: "2rem" }}
      >
        <h3>Add New Menu Item</h3>
        <div className="filters-bar">
          <input
            type="text"
            placeholder="Dish Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Starters">Starters</option>
            <option value="Mains">Mains</option>
            <option value="Desserts">Desserts</option>
            <option value="Beverages">Beverages</option>
          </select>
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Price ($)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </div>
        <input
          type="text"
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <input
          type="text"
          placeholder="Ingredients (comma separated)"
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
        />
        <input
          type="text"
          placeholder="Dietary tags (e.g. Vegetarian, Gluten-Free)"
          value={dietary}
          onChange={(e) => setDietary(e.target.value)}
        />
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input
            type="checkbox"
            checked={isSpecial}
            onChange={(e) => setIsSpecial(e.target.checked)}
          />
          Feature as Today's Special
        </label>
        <button type="submit" className="btn-primary">
          Add Dish to Menu
        </button>
      </form>

      {/* Manage Menu Items */}
      <h3>Manage Menu Items</h3>
      {menuItems.map((item) => (
        <div key={item.id} className="order-card">
          <div>
            <strong>{item.name}</strong> ({item.category}) — $
            {Number(item.price).toFixed(2)}
            <p style={{ margin: "0.2rem 0", fontSize: "0.85rem" }}>
              Status: {item.available ? "Available" : "Out of Stock"}
            </p>
          </div>
          <div className="qty-controls">
            <button onClick={() => handleToggleAvailability(item.id)}>
              {item.available ? "Mark Unavailable" : "Mark Available"}
            </button>
            <button
              onClick={() => handleDeleteMenuItem(item.id)}
              className="btn-danger"
            >
              Delete
            </button>
          </div>
        </div>
      ))}

      {/* Manage Incoming Orders */}
      <h3 style={{ marginTop: "2rem" }}>Incoming Orders</h3>
      {orders.length === 0 ? (
        <p>No customer orders yet.</p>
      ) : (
        orders.map((ord) => (
          <div key={ord._id} className="order-card">
            <div>
              <strong>Order #{ord._id.slice(-6)}</strong> —{" "}
              {ord.user?.name || "Customer"} ({ord.orderType})
              <p>Total: ${Number(ord.total).toFixed(2)}</p>
            </div>
            <select
              value={ord.status}
              onChange={(e) => handleOrderStatus(ord._id, e.target.value)}
            >
              <option value="Pending">Pending</option>
              <option value="Preparing">Preparing</option>
              <option value="Ready">Ready</option>
              <option value="Delivered">Delivered</option>
              <option value="Canceled">Canceled</option>
            </select>
          </div>
        ))
      )}

      {/* Manage Table Reservations */}
      <h3 style={{ marginTop: "2rem" }}>Table Reservations</h3>
      {reservations.length === 0 ? (
        <p>No reservations to review.</p>
      ) : (
        reservations.map((res) => (
          <div key={res._id} className="order-card">
            <div>
              <strong>
                {res.reservationType} (Table #{res.tableNumber})
              </strong>{" "}
              — {res.customerName} ({res.guests} guests)
              <p>
                {res.date} at {res.time} | Status: <strong>{res.status}</strong>
              </p>
            </div>
            <div className="qty-controls">
              <button
                onClick={() => handleReservationStatus(res._id, "Confirmed")}
              >
                Confirm
              </button>
              <button
                onClick={() => handleReservationStatus(res._id, "Completed")}
              >
                Complete
              </button>
              <button
                onClick={() => handleReservationStatus(res._id, "Canceled")}
                className="btn-danger"
              >
                Cancel
              </button>
            </div>
          </div>
        ))
      )}

      {/* Manage Special Events */}
      <h3 style={{ marginTop: "2rem" }}>Special Events</h3>
      {events.length === 0 ? (
        <p>No special events to review.</p>
      ) : (
        events.map((ev) => (
          <div key={ev._id} className="order-card">
            <div>
              <strong>{ev.eventType}</strong> — {ev.organizerName} ({ev.guests}{" "}
              guests)
              <p>
                {ev.date} at {ev.time} | Status: <strong>{ev.status}</strong>
              </p>
            </div>
            <div className="qty-controls">
              <button onClick={() => handleEventStatus(ev._id, "Approved")}>
                Approve
              </button>
              <button
                onClick={() => handleEventStatus(ev._id, "Canceled")}
                className="btn-danger"
              >
                Cancel
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
