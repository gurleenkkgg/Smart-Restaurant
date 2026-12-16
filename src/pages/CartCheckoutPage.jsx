import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { RestaurantContext } from "../context/RestaurantContext";

export default function CartCheckoutPage() {
  const {
    cart,
    updateQuantity,
    removeFromCart,
    placeOrder,
    cancelOrder,
    orders,
    currentUser,
    t,
  } = useContext(RestaurantContext);

  const [orderType, setOrderType] = useState("Delivery");
  const [address, setAddress] = useState(() => currentUser?.address || "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setError("Please sign in on the Account page before placing an order.");
      return;
    }
    if (orderType === "Delivery" && !address.trim()) {
      setError("Please enter a delivery address.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const created = await placeOrder({
        orderType,
        deliveryAddress: address,
        notes,
      });
      setConfirmedOrder(created);
      setNotes("");
    } catch (err) {
      setError(err.message || "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <h2>{t("cartTitle")}</h2>

      {confirmedOrder && (
        <div className="success-banner">
          Order #{confirmedOrder._id.slice(-6)} confirmed! Status:{" "}
          <strong>{confirmedOrder.status}</strong>
        </div>
      )}

      {cart.length === 0 ? (
        <p>{t("emptyCart")}</p>
      ) : (
        <div className="checkout-layout">
          <div className="cart-list">
            {cart.map((item) => (
              <div key={item.id} className="cart-item">
                <div>
                  <h4>{item.name}</h4>
                  <p>${Number(item.price).toFixed(2)} each</p>
                </div>
                <div className="qty-controls">
                  <button onClick={() => updateQuantity(item.id, -1)}>-</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, 1)}>+</button>
                  <button
                    onClick={() => removeFromCart(item.id)}
                    className="btn-danger"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            <h3>Total: ${subtotal.toFixed(2)}</h3>
          </div>

          <form onSubmit={handleCheckout} className="checkout-form">
            <h3>Order Details</h3>
            {!currentUser && (
              <p className="error-text">
                You must <Link to="/profile">sign in</Link> to place an order.
              </p>
            )}
            {error && <p className="error-text">{error}</p>}

            <div className="radio-group">
              <label>
                <input
                  type="radio"
                  value="Delivery"
                  checked={orderType === "Delivery"}
                  onChange={(e) => setOrderType(e.target.value)}
                />
                Delivery
              </label>
              <label>
                <input
                  type="radio"
                  value="Pickup"
                  checked={orderType === "Pickup"}
                  onChange={(e) => setOrderType(e.target.value)}
                />
                Pickup
              </label>
            </div>

            {orderType === "Delivery" && (
              <input
                type="text"
                placeholder="Delivery Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            )}

            <input
              type="text"
              placeholder="Order notes (allergies, extra sauce, etc.)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting || !currentUser}
            >
              {submitting
                ? "Submitting..."
                : `${t("placeOrder")} ($${subtotal.toFixed(2)})`}
            </button>
          </form>
        </div>
      )}

      {/* Order Status Tracker */}
      <div className="orders-history">
        <h3>Recent Orders & Live Status</h3>
        {!currentUser ? (
          <p>
            <Link to="/profile">Sign in</Link> to view your order history.
          </p>
        ) : orders.length === 0 ? (
          <p>No orders placed yet.</p>
        ) : (
          orders.map((ord) => (
            <div key={ord._id} className="order-card">
              <div>
                <p>
                  <strong>Order #{ord._id.slice(-6)}</strong> ({ord.orderType}) — Total: $
                  {Number(ord.total).toFixed(2)}
                </p>
                <p>
                  Status: <span className="status-badge">{ord.status}</span> (
                  {new Date(ord.createdAt).toLocaleString()})
                </p>
              </div>
              {ord.status === "Pending" && (
                <button
                  onClick={() => cancelOrder(ord._id)}
                  className="btn-danger"
                >
                  Cancel Order
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
