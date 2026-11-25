import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api";
import type { Account } from "./marketplaceTypes";

type OrderMessage = {
  _id: string;
  body: string;
  createdAt: string;
  sender: { _id: string; name: string; role: string };
};

export function OrderChat({ orderId, user }: { orderId: string; user: Account }) {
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

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setNotice("");
    try {
      await apiRequest(`/messages/${orderId}`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      setDraft("");
      await loadMessages();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not send this message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="order-chat">
      <button className="portal-secondary" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? "Close conversation" : user.role === "seller" ? "Message buyer" : "Message seller"}
      </button>
      {open && (
        <div className="order-chat-panel">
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
        </div>
      )}
    </section>
  );
}
