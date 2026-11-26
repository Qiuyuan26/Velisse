import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api";
import type { Account, MarketplaceOrder } from "./marketplaceTypes";

type OrderMessage = {
  _id: string;
  body: string;
  createdAt: string;
  sender: { _id: string; name: string; role: string };
};

export function OrderChat({ orderId, user, order }: { orderId: string; user: Account; order: MarketplaceOrder }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    setMessages(await apiRequest<OrderMessage[]>(`/messages/${orderId}`));
  }, [orderId]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const refresh = () => {
      apiRequest<OrderMessage[]>(`/messages/${orderId}`)
        .then((result) => { if (active) setMessages(result); })
        .catch((error: unknown) => {
          if (active) setNotice(error instanceof Error ? error.message : "Could not load messages.");
        });
    };
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [open, orderId]);

  async function postMessage(body: string, clearDraft: boolean) {
    if (!body) return;
    setSending(true);
    setNotice("");
    try {
      await apiRequest(`/messages/${orderId}`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      if (clearDraft) setDraft("");
      await loadMessages();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not send this message.");
    } finally {
      setSending(false);
    }
  }

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await postMessage(draft.trim(), true);
  }

  function shareOrderDetails() {
    const itemSummary = order.items
      .map((item) => `${item.name.slice(0, 60)}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`)
      .join("; ");
    const summary = `Order #${orderId.slice(-8).toUpperCase()}\nItems: ${itemSummary}\nTotal: PHP ${order.total.toFixed(2)} (cash on delivery)`;
    void postMessage(summary, false);
  }

  return (
    <section className="order-chat">
      <button className="portal-secondary" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? "Close conversation" : user.role === "seller" ? "Contact buyer" : user.role === "admin" ? "Open buyer and seller chat" : "Contact seller"}
      </button>
      {open && (
        <div className="order-chat-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}>
        <section className="order-chat-panel" id={`conversation-${orderId}`} role="dialog" aria-modal="true" aria-labelledby={`conversation-title-${orderId}`}>
          <header className="order-chat-heading">
            <div>
              <strong id={`conversation-title-${orderId}`}>
                {user.role === "seller" ? `Chat with ${order.customer?.name || "buyer"}` : user.role === "admin" ? `Order chat · ${order.customer?.name || "buyer"} and ${order.seller?.storeName || "seller"}` : `Chat with ${order.seller?.storeName || "seller"}`}
              </strong>
              <span>Order {orderId.slice(-8).toUpperCase()}</span>
            </div>
            <button type="button" className="portal-secondary" onClick={() => setOpen(false)}>Close</button>
          </header>
          <button className="portal-secondary chat-share-order" type="button" onClick={shareOrderDetails} disabled={sending}>
            {sending ? "Sending..." : "Send order details"}
          </button>
          <div className="chat-message-list" role="log" aria-live="polite">
            {messages.length === 0 ? <p>No messages yet. Start the conversation.</p> : messages.map((message) => (
              <article className={message.sender._id === user.id ? "chat-message own" : "chat-message"} key={message._id}>
                <strong>{message.sender._id === user.id ? "You" : message.sender.name}</strong>
                <p>{message.body}</p>
                <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
              </article>
            ))}
          </div>
          <form className="chat-compose" onSubmit={(event) => void sendMessage(event)}>
            <label className="visually-hidden" htmlFor={`message-${orderId}`}>Write a message</label>
            <textarea id={`message-${orderId}`} value={draft} maxLength={2000} rows={2} placeholder="Write a message..." onChange={(event) => setDraft(event.target.value)} required />
            <button type="submit" className="portal-secondary" disabled={sending || !draft.trim()}>{sending ? "Sending..." : "Send"}</button>
          </form>
          {notice && <p className="portal-notice" role="status">{notice}</p>}
        </section>
        </div>
      )}
    </section>
  );
}

export function MessageCenter({ orders, user }: { orders: MarketplaceOrder[]; user: Account }) {
  const conversations = orders.filter((order) => order.status !== "cancelled");
  return (
    <section className="portal-panel message-center">
      <h2>Messages</h2>
      <p>{user.role === "admin" ? "Admin messages are shared with the buyer and seller in that order." : "Contact the other person from any of your non-cancelled orders."}</p>
      {conversations.length === 0 ? (
        <p>Your conversations will appear here for each non-cancelled order.</p>
      ) : conversations.map((order) => {
        const contactName = user.role === "admin"
          ? `${order.customer?.name || "Buyer"} · ${order.seller?.storeName || "Seller"}`
          : user.role === "seller"
          ? order.customer?.name || "Buyer"
          : order.seller?.storeName || "Seller";
        return (
          <article className="message-thread-card" key={order._id}>
            <header>
              <div>
                <strong>{contactName}</strong>
                <span>Order {order._id.slice(-8).toUpperCase()} · {new Date(order.createdAt).toLocaleDateString()}</span>
              </div>
              <span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span>
            </header>
            <p className="message-thread-items">
              {order.items.map((item) => `${item.name}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`).join(", ")}
            </p>
            <OrderChat orderId={order._id} user={user} order={order} />
          </article>
        );
      })}
    </section>
  );
}
