import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { RestaurantContext } from "../context/RestaurantContext";

export default function ReservationsPage() {
  const {
    reservations,
    addReservation,
    cancelReservation,
    events,
    addEvent,
    cancelEvent,
    currentUser,
    t,
  } = useContext(RestaurantContext);

  const [bookingCategory, setBookingCategory] = useState("table"); // "table" | "event"
  const [reservationType, setReservationType] = useState("Standard");
  const [tableNumber, setTableNumber] = useState("");
  const [eventType, setEventType] = useState("Birthday Party");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [guests, setGuests] = useState(2);
  const [specialRequests, setSpecialRequests] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMsg, setConfirmationMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setError("Please sign in on the Account page to make a booking.");
      return;
    }
    if (!date || !time) {
      setError("Please select a date and time.");
      return;
    }

    setError("");
    setConfirmationMsg("");
    setSubmitting(true);

    try {
      if (bookingCategory === "table") {
        const payload = {
          date,
          time,
          guests: Number(guests),
          reservationType,
          specialRequests,
          ...(tableNumber ? { tableNumber: Number(tableNumber) } : {}),
        };
        const created = await addReservation(payload);
        setConfirmationMsg(
          `Confirmed! Table #${created.tableNumber} (${created.reservationType}) for ${created.guests} guests on ${created.date} at ${created.time}.`
        );
      } else {
        const created = await addEvent({
          eventType,
          date,
          time,
          guests: Number(guests),
          additionalRequirements: specialRequests,
        });
        setConfirmationMsg(
          `Special Event "${created.eventType}" for ${created.guests} guests on ${created.date} at ${created.time} submitted (Status: ${created.status}).`
        );
      }
      setDate("");
      setTime("");
      setGuests(bookingCategory === "table" ? 2 : 20);
      setTableNumber("");
      setSpecialRequests("");
    } catch (err) {
      setError(err.message || "Could not complete booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <h2>{t("reservationsTitle")}</h2>

      {confirmationMsg && <div className="success-banner">{confirmationMsg}</div>}

      <div className="checkout-layout">
        <form onSubmit={handleSubmit} className="checkout-form">
          <h3>Book a Table or Special Event</h3>
          {!currentUser && (
            <p className="error-text">
              Please <Link to="/profile">sign in</Link> to book a table or event.
            </p>
          )}
          {error && <p className="error-text">{error}</p>}

          <div className="radio-group">
            <label>
              <input
                type="radio"
                value="table"
                checked={bookingCategory === "table"}
                onChange={() => {
                  setBookingCategory("table");
                  setGuests(2);
                  setError("");
                }}
              />
              Table Reservation
            </label>
            <label>
              <input
                type="radio"
                value="event"
                checked={bookingCategory === "event"}
                onChange={() => {
                  setBookingCategory("event");
                  setGuests(20);
                  setError("");
                }}
              />
              Special Event
            </label>
          </div>

          {bookingCategory === "table" ? (
            <>
              <label>
                Seating Preference:
                <select
                  value={reservationType}
                  onChange={(e) => setReservationType(e.target.value)}
                >
                  <option value="Standard">Standard</option>
                  <option value="Window">Window</option>
                  <option value="Patio">Patio</option>
                  <option value="Booth">Booth</option>
                </select>
              </label>

              <label>
                Table Number (optional, 1-10):
                <input
                  type="number"
                  min="1"
                  max="10"
                  placeholder="Auto-assign"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                />
              </label>
            </>
          ) : (
            <label>
              Event Type:
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
              >
                <option value="Birthday Party">Birthday Party</option>
                <option value="Corporate Gathering">Corporate Gathering</option>
                <option value="Anniversary">Anniversary</option>
                <option value="Private Dining">Private Dining</option>
                <option value="Other">Other</option>
              </select>
            </label>
          )}

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />

          <label>
            Number of Guests:
            <input
              type="number"
              min={bookingCategory === "table" ? 1 : 5}
              max={bookingCategory === "table" ? 20 : 150}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
            />
          </label>

          <input
            type="text"
            placeholder={
              bookingCategory === "table"
                ? "Special requests (high chair, allergies...)"
                : "Event details (cake, projector, custom menu...)"
            }
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
          />

          <button
            type="submit"
            className="btn-primary"
            disabled={submitting || !currentUser}
          >
            {submitting ? "Submitting..." : "Confirm Booking"}
          </button>
        </form>

        <div>
          <h3>Your Table Reservations</h3>
          {!currentUser ? (
            <p>
              <Link to="/profile">Sign in</Link> to view your bookings.
            </p>
          ) : reservations.length === 0 ? (
            <p>No active table reservations yet.</p>
          ) : (
            reservations.map((res) => (
              <div key={res._id} className="order-card">
                <div>
                  <h4>
                    {res.reservationType} (Table #{res.tableNumber}) — {res.customerName}
                  </h4>
                  <p>
                    {res.date} at {res.time} ({res.guests} guests)
                  </p>
                  {res.specialRequests && (
                    <p>
                      <small>{res.specialRequests}</small>
                    </p>
                  )}
                  <span className="status-badge">{res.status}</span>
                </div>
                {res.status !== "Canceled" && res.status !== "Completed" && (
                  <button
                    onClick={() => cancelReservation(res._id)}
                    className="btn-danger"
                  >
                    Cancel
                  </button>
                )}
              </div>
            ))
          )}

          <h3 style={{ marginTop: "2rem" }}>Your Special Events</h3>
          {!currentUser ? (
            <p>Sign in to view your special events.</p>
          ) : events.length === 0 ? (
            <p>No special event bookings yet.</p>
          ) : (
            events.map((ev) => (
              <div key={ev._id} className="order-card">
                <div>
                  <h4>
                    {ev.eventType} — {ev.organizerName}
                  </h4>
                  <p>
                    {ev.date} at {ev.time} ({ev.guests} guests)
                  </p>
                  {ev.additionalRequirements && (
                    <p>
                      <small>{ev.additionalRequirements}</small>
                    </p>
                  )}
                  <span className="status-badge">{ev.status}</span>
                </div>
                {ev.status === "Pending" && (
                  <button
                    onClick={() => cancelEvent(ev._id)}
                    className="btn-danger"
                  >
                    Delete
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
