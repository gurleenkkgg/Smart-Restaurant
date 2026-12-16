import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { useContext } from "react";
import { RestaurantProvider, RestaurantContext } from "./context/RestaurantContext";
import MenuPage from "./pages/MenuPage";
import CartCheckoutPage from "./pages/CartCheckoutPage";
import ReservationsPage from "./pages/ReservationsPage";
import ProfilePage from "./pages/ProfilePage";
import AdminDashboard from "./pages/AdminDashboard";
import AiChatWidget from "./components/AiChatWidget";
import "./App.css";

function Navigation() {
  const { cart, currentUser, language, changeLanguage, t } =
    useContext(RestaurantContext);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <nav className="navbar">
      <h1>{t("brand")}</h1>
      <div className="nav-links">
        <Link to="/">{t("navMenu")}</Link>
        <Link to="/reservations">{t("navReservations")}</Link>
        <Link to="/cart">
          {t("navCart")} ({totalItems})
        </Link>
        <Link to="/profile">{currentUser ? currentUser.name : t("navAccount")}</Link>
        {currentUser?.role === "admin" && (
          <Link to="/admin">{t("navAdmin")}</Link>
        )}
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => changeLanguage(e.target.value)}
          style={{
            padding: "0.25rem 0.5rem",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          <option value="en">EN</option>
          <option value="fr">FR</option>
          <option value="es">ES</option>
        </select>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <RestaurantProvider>
      <BrowserRouter>
        <Navigation />
        <Routes>
          <Route path="/" element={<MenuPage />} />
          <Route path="/reservations" element={<ReservationsPage />} />
          <Route path="/cart" element={<CartCheckoutPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminDashboard />} />
        </Routes>
        <AiChatWidget />
      </BrowserRouter>
    </RestaurantProvider>
  );
}
