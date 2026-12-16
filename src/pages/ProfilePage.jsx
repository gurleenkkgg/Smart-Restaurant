import { useContext, useState } from "react";
import { RestaurantContext } from "../context/RestaurantContext";

export default function ProfilePage() {
  const {
    currentUser,
    authLoading,
    login,
    register,
    logout,
    updateProfile,
    submitFeedback,
    orders,
    reservations,
    events,
    t,
  } = useContext(RestaurantContext);

  const [mode, setMode] = useState("login");
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [addressInput, setAddressInput] = useState("");
  const [dietPref, setDietPref] = useState("None");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Feedback state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [feedbackResult, setFeedbackResult] = useState(null);
  const [feedbackError, setFeedbackError] = useState("");

  // Profile preference edit state
  const [prefMessage, setPrefMessage] = useState("");

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(emailInput, passwordInput);
      } else {
        await register({
          name: nameInput,
          email: emailInput,
          password: passwordInput,
          phone: phoneInput,
          address: addressInput,
          dietaryPreferences: dietPref === "None" ? [] : [dietPref],
        });
      }
    } catch (err) {
      setAuthError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (email) => {
    setAuthError("");
    setSubmitting(true);
    try {
      await login(email, "Password123!");
    } catch (err) {
      setAuthError(err.message || "Demo login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDietary = async (newPref) => {
    setPrefMessage("");
    try {
      await updateProfile({
        dietaryPreferences: newPref === "None" ? [] : [newPref],
      });
      setPrefMessage("Preferences saved.");
    } catch (err) {
      setPrefMessage(err.message || "Failed to update preference.");
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackError("");
    setFeedbackResult(null);
    if (!comment.trim()) {
      setFeedbackError("Please enter a comment.");
      return;
    }
    try {
      const saved = await submitFeedback({
        rating,
        comment,
        customerName: currentUser?.name,
      });
      setFeedbackResult(saved);
      setComment("");
    } catch (err) {
      setFeedbackError(err.message || "Failed to submit feedback.");
    }
  };

  if (authLoading) {
    return (
      <div className="page-container">
        <p>Checking session...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="page-container">
        <h2>{t("accountTitle")}</h2>

        <div className="category-tabs" style={{ marginBottom: "1rem" }}>
          <button
            type="button"
            className={mode === "login" ? "tab active" : "tab"}
            onClick={() => {
              setMode("login");
              setAuthError("");
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={mode === "register" ? "tab active" : "tab"}
            onClick={() => {
              setMode("register");
              setAuthError("");
            }}
          >
            Create Account
          </button>
        </div>

        <form
          onSubmit={handleAuthSubmit}
          className="checkout-form"
          style={{ maxWidth: "460px" }}
        >
          <h3>{mode === "login" ? "Sign In" : "Create Customer Account"}</h3>
          {authError && <p className="error-text">{authError}</p>}

          {mode === "register" && (
            <input
              type="text"
              placeholder="Full Name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              required
            />
          )}

          <input
            type="email"
            placeholder="Email Address"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            minLength={6}
            required
          />

          {mode === "register" && (
            <>
              <input
                type="text"
                placeholder="Phone (optional)"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
              />
              <input
                type="text"
                placeholder="Delivery Address (optional)"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
              />
              <label>
                Dietary Preference:
                <select
                  value={dietPref}
                  onChange={(e) => setDietPref(e.target.value)}
                >
                  <option value="None">No Preference</option>
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Gluten-Free">Gluten-Free</option>
                </select>
              </label>
            </>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting
              ? "Please wait..."
              : mode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>

          <div style={{ marginTop: "1rem", borderTop: "1px solid #444", paddingTop: "0.75rem" }}>
            <p style={{ fontSize: "0.85rem", marginBottom: "0.5rem" }}>
              Quick Demo Sign-In:
            </p>
            <div className="qty-controls">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin("customer@smartrestaurant.com")}
              >
                Demo Customer
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin("admin@smartrestaurant.com")}
              >
                Demo Admin
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  const currentDiet =
    currentUser.dietaryPreferences?.length > 0
      ? currentUser.dietaryPreferences[0]
      : "None";

  return (
    <div className="page-container">
      <div className="order-card">
        <div>
          <h2>
            Welcome, {currentUser.name} ({currentUser.role})
          </h2>
          <p>Email: {currentUser.email}</p>
          {currentUser.address && <p>Address: {currentUser.address}</p>}
          <label style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}>
            Dietary Preference:
            <select
              value={currentDiet}
              onChange={(e) => handleSaveDietary(e.target.value)}
            >
              <option value="None">No Preference</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Gluten-Free">Gluten-Free</option>
            </select>
          </label>
          {prefMessage && <p style={{ fontSize: "0.85rem" }}>{prefMessage}</p>}
        </div>
        <button onClick={logout} className="btn-danger">
          Sign Out
        </button>
      </div>

      <h3>Order History ({orders.length})</h3>
      {orders.length === 0 ? (
        <p>No past orders yet.</p>
      ) : (
        orders.map((o) => (
          <div key={o._id} className="order-card">
            <div>
              <strong>Order #{o._id.slice(-6)}</strong> ({o.orderType}) — $
              {Number(o.total).toFixed(2)}
              <p style={{ fontSize: "0.85rem", margin: "0.2rem 0" }}>
                {o.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}
              </p>
            </div>
            <span className="status-badge">{o.status}</span>
          </div>
        ))
      )}

      <h3>Reservation History ({reservations.length})</h3>
      {reservations.length === 0 ? (
        <p>No reservations yet.</p>
      ) : (
        reservations.map((r) => (
          <div key={r._id} className="order-card">
            <p>
              {r.reservationType} (Table {r.tableNumber}) on {r.date} at {r.time} —{" "}
              {r.guests} guests
            </p>
            <span className="status-badge">{r.status}</span>
          </div>
        ))
      )}

      <h3>Special Events ({events.length})</h3>
      {events.length === 0 ? (
        <p>No special events yet.</p>
      ) : (
        events.map((ev) => (
          <div key={ev._id} className="order-card">
            <p>
              {ev.eventType} on {ev.date} at {ev.time} ({ev.guests} guests)
            </p>
            <span className="status-badge">{ev.status}</span>
          </div>
        ))
      )}

      {/* Customer Feedback with AI Sentiment Analysis */}
      <form
        onSubmit={handleFeedbackSubmit}
        className="checkout-form"
        style={{ marginTop: "2rem", maxWidth: "520px" }}
      >
        <h3>Leave Dining Feedback (AI Sentiment Analysis)</h3>
        {feedbackError && <p className="error-text">{feedbackError}</p>}
        {feedbackResult && (
          <div className="success-banner">
            Thank you! Detected Sentiment:{" "}
            <strong>{feedbackResult.sentiment}</strong>
          </div>
        )}
        <label>
          Rating (1-5):
          <select
            value={rating}
            onChange={(e) => setRating(Number(e.target.value))}
          >
            <option value={5}>5 - Excellent</option>
            <option value={4}>4 - Good</option>
            <option value={3}>3 - Average</option>
            <option value={2}>2 - Poor</option>
            <option value={1}>1 - Terrible</option>
          </select>
        </label>
        <input
          type="text"
          placeholder="Share your experience (e.g. Delicious pasta and fast service!)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <button type="submit" className="btn-primary">
          Submit Feedback
        </button>
      </form>
    </div>
  );
}
