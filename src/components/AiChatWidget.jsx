import { useContext, useState } from "react";
import { apiRequest } from "../api/client";
import { RestaurantContext } from "../context/RestaurantContext";
import { aiDataset } from "../data/aiResponses";

export default function AiChatWidget() {
  const { orders, t } = useContext(RestaurantContext);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: "ai",
      text: "Hi! I'm your Smart Restaurant Assistant. Ask me about specials, dietary options, or recommendations!",
    },
  ]);

  const getLocalFallbackReply = (userText) => {
    const lower = userText.toLowerCase();
    if (
      (lower.includes("last time") || lower.includes("previous")) &&
      orders.length > 0
    ) {
      const lastItems = orders[0].items.map((i) => i.name).join(" and ");
      return `Your previous order was ${lastItems}.`;
    }

    const match = aiDataset.find(
      (entry) =>
        entry.question.toLowerCase() === lower ||
        entry.keywords.some((kw) => lower.includes(kw))
    );

    return match
      ? match.answer
      : "I can help with today's specials, vegetarian or gluten-free meals, popular desserts, and order history.";
  };

  const handleSend = async (questionText) => {
    const textToSend = (questionText || input).trim();
    if (!textToSend || loading) return;

    const userMsg = { sender: "user", text: textToSend };
    setMessages((prev) => [...prev, userMsg]);
    if (!questionText) setInput("");
    setLoading(true);

    try {
      const res = await apiRequest("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: textToSend }),
      });
      setMessages((prev) => [...prev, { sender: "ai", text: res.reply }]);
    } catch {
      const fallback = getLocalFallbackReply(textToSend);
      setMessages((prev) => [...prev, { sender: "ai", text: fallback }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-widget-container">
      {isOpen && (
        <div className="ai-chat-box">
          <div className="ai-header">
            <span>{t("aiTitle")}</span>
            <button onClick={() => setIsOpen(false)}>X</button>
          </div>

          <div className="ai-messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`chat-bubble ${msg.sender}`}>
                {msg.text}
              </div>
            ))}
            {loading && <div className="chat-bubble ai">Thinking...</div>}
          </div>

          <div className="ai-quick-questions">
            {aiDataset.slice(0, 4).map((item) => (
              <button
                key={item.question}
                type="button"
                disabled={loading}
                onClick={() => handleSend(item.question)}
              >
                {item.question}
              </button>
            ))}
          </div>

          <form
            className="ai-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              type="text"
              placeholder="Ask a question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={loading}>
              Send
            </button>
          </form>
        </div>
      )}

      <button className="ai-toggle-btn" onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? t("aiToggleClose") : t("aiToggleOpen")}
      </button>
    </div>
  );
}
