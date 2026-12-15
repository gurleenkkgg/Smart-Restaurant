import { createContext, useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { translations } from "../data/translations";

export const RestaurantContext = createContext();

function normalizeMenuItem(item) {
  return {
    ...item,
    id: item._id || item.id,
  };
}

export function RestaurantProvider({ children }) {
  const [menuItems, setMenuItems] = useState([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState("");

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem("sr_cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [events, setEvents] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [language, setLanguage] = useState(
    () => localStorage.getItem("sr_lang") || "en"
  );

  const t = useCallback(
    (key) => translations[language]?.[key] || translations.en[key] || key,
    [language]
  );

  const changeLanguage = (lang) => {
    setLanguage(lang);
    localStorage.setItem("sr_lang", lang);
  };

  useEffect(() => {
    localStorage.setItem("sr_cart", JSON.stringify(cart));
  }, [cart]);

  const fetchMenu = useCallback(async () => {
    setMenuLoading(true);
    setMenuError("");
    try {
      const res = await apiRequest("/api/menu");
      setMenuItems((res.data || []).map(normalizeMenuItem));
    } catch (err) {
      setMenuError(err.message || "Failed to load menu.");
    } finally {
      setMenuLoading(false);
    }
  }, []);

  const fetchUserRecords = useCallback(async () => {
    try {
      const [ordersRes, resvRes, eventsRes] = await Promise.all([
        apiRequest("/api/orders"),
        apiRequest("/api/reservations"),
        apiRequest("/api/events"),
      ]);
      setOrders(ordersRes.data || []);
      setReservations(resvRes.data || []);
      setEvents(eventsRes.data || []);
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  const restoreSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await apiRequest("/api/auth/me");
      setCurrentUser(res.user);
      await fetchUserRecords();
    } catch {
      setCurrentUser(null);
      localStorage.removeItem("sr_token");
    } finally {
      setAuthLoading(false);
    }
  }, [fetchUserRecords]);

  useEffect(() => {
    fetchMenu();
    restoreSession();
  }, [fetchMenu, restoreSession]);

  // Auth actions
  const login = async (email, password) => {
    const res = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (res.token) localStorage.setItem("sr_token", res.token);
    setCurrentUser(res.user);
    await fetchUserRecords();
    return res.user;
  };

  const register = async (formData) => {
    const res = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(formData),
    });
    if (res.token) localStorage.setItem("sr_token", res.token);
    setCurrentUser(res.user);
    await fetchUserRecords();
    return res.user;
  };

  const logout = async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } finally {
      localStorage.removeItem("sr_token");
      setCurrentUser(null);
      setOrders([]);
      setReservations([]);
      setEvents([]);
    }
  };

  const updateProfile = async (updates) => {
    if (!currentUser) throw new Error("Not signed in.");
    const res = await apiRequest(`/api/users/${currentUser.id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    });
    setCurrentUser(res.user);
    return res.user;
  };

  // Cart actions
  const addToCart = (item) => {
    const itemId = item._id || item.id;
    setCart((prevCart) => {
      const existing = prevCart.find((i) => (i._id || i.id) === itemId);
      if (existing) {
        return prevCart.map((i) =>
          (i._id || i.id) === itemId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prevCart, { ...item, id: itemId, quantity: 1 }];
    });
  };

  const updateQuantity = (id, amount) => {
    setCart((prevCart) =>
      prevCart
        .map((item) =>
          (item._id || item.id) === id
            ? { ...item, quantity: item.quantity + amount }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id) => {
    setCart((prevCart) => prevCart.filter((item) => (item._id || item.id) !== id));
  };

  // Order actions
  const placeOrder = async ({ orderType, deliveryAddress, notes = "" }) => {
    const payload = {
      orderType: orderType.toLowerCase(),
      deliveryAddress: orderType.toLowerCase() === "delivery" ? deliveryAddress : "",
      notes,
      items: cart.map((item) => ({
        menuItem: item._id || item.id,
        quantity: item.quantity,
      })),
    };
    const res = await apiRequest("/api/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setOrders((prev) => [res.data, ...prev]);
    setCart([]);
    return res.data;
  };

  const cancelOrder = async (id) => {
    await apiRequest(`/api/orders/${id}`, { method: "DELETE" });
    setOrders((prev) => prev.filter((o) => o._id !== id));
  };

  // Reservation actions
  const addReservation = async (bookingDetails) => {
    const res = await apiRequest("/api/reservations", {
      method: "POST",
      body: JSON.stringify(bookingDetails),
    });
    setReservations((prev) => [res.data, ...prev]);
    return res.data;
  };

  const cancelReservation = async (id) => {
    const res = await apiRequest(`/api/reservations/${id}/cancel`, {
      method: "PATCH",
    });
    setReservations((prev) => prev.map((r) => (r._id === id ? res.data : r)));
    return res.data;
  };

  // Event actions
  const addEvent = async (eventDetails) => {
    const res = await apiRequest("/api/events", {
      method: "POST",
      body: JSON.stringify(eventDetails),
    });
    setEvents((prev) => [res.data, ...prev]);
    return res.data;
  };

  const cancelEvent = async (id) => {
    await apiRequest(`/api/events/${id}`, { method: "DELETE" });
    setEvents((prev) => prev.filter((e) => e._id !== id));
  };

  // Feedback action
  const submitFeedback = async ({ rating, comment, customerName }) => {
    const res = await apiRequest("/api/ai/feedback", {
      method: "POST",
      body: JSON.stringify({ rating: Number(rating), comment, customerName }),
    });
    return res.data;
  };

  // Admin actions
  const createMenuItem = async (payload) => {
    const res = await apiRequest("/api/menu", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const normalized = normalizeMenuItem(res.data);
    setMenuItems((prev) => [...prev, normalized]);
    return normalized;
  };

  const toggleMenuAvailability = async (id) => {
    const res = await apiRequest(`/api/menu/${id}/availability`, {
      method: "PATCH",
    });
    const normalized = normalizeMenuItem(res.data);
    setMenuItems((prev) => prev.map((m) => (m.id === id ? normalized : m)));
    return normalized;
  };

  const deleteMenuItem = async (id) => {
    await apiRequest(`/api/menu/${id}`, { method: "DELETE" });
    setMenuItems((prev) => prev.filter((m) => m.id !== id));
  };

  const updateOrderStatus = async (id, status) => {
    const res = await apiRequest(`/api/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    setOrders((prev) => prev.map((o) => (o._id === id ? res.data : o)));
    return res.data;
  };

  const updateReservationStatus = async (id, status) => {
    const res = await apiRequest(`/api/reservations/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    setReservations((prev) => prev.map((r) => (r._id === id ? res.data : r)));
    return res.data;
  };

  const updateEventStatus = async (id, status) => {
    const res = await apiRequest(`/api/events/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    setEvents((prev) => prev.map((e) => (e._id === id ? res.data : e)));
    return res.data;
  };

  const fetchAdminDashboard = useCallback(async () => {
    const res = await apiRequest("/api/admin/dashboard");
    return res.data;
  }, []);

  return (
    <RestaurantContext.Provider
      value={{
        menuItems,
        menuLoading,
        menuError,
        fetchMenu,
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        orders,
        placeOrder,
        cancelOrder,
        reservations,
        addReservation,
        cancelReservation,
        events,
        addEvent,
        cancelEvent,
        currentUser,
        authLoading,
        login,
        register,
        logout,
        updateProfile,
        submitFeedback,
        createMenuItem,
        toggleMenuAvailability,
        deleteMenuItem,
        updateOrderStatus,
        updateReservationStatus,
        updateEventStatus,
        fetchAdminDashboard,
        fetchUserRecords,
        language,
        changeLanguage,
        t,
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
}
