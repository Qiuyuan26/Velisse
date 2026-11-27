import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api";
import type { Account } from "./marketplaceTypes";

type Participant = { id: string; name: string; role: string };
type PrivateMessage = {
  _id: string;
  body: string;
  createdAt: string;
  sender: { _id: string; name: string; role: string };
};
type Thread = {
  participant: Participant;
  lastMessage: { body: string; senderId: string; createdAt: string };
};

export function PrivateMessageCenter({
  user,
  initialParticipant,
}: {
  user: Account;
  initialParticipant?: Participant;
}) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [participant, setParticipant] = useState<Participant | null>(initialParticipant ?? null);
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async (participantId: string) => {
    setMessages(await apiRequest<PrivateMessage[]>(`/private-messages/${participantId}`));
  }, []);

  useEffect(() => {
    let active = true;
    const refreshThreads = () => {
      apiRequest<Thread[]>("/private-messages")
        .then((result) => {
          if (!active) return;
          setThreads(result);
          setParticipant((current) => current ?? result[0]?.participant ?? null);
        })
        .catch((error: unknown) => {
          if (active) setNotice(error instanceof Error ? error.message : "Could not load private messages.");
        });
    };
    refreshThreads();
    const timer = window.setInterval(refreshThreads, 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!participant) {
      setMessages([]);
      return;
    }
    let active = true;
    const refresh = () => {
      apiRequest<PrivateMessage[]>(`/private-messages/${participant.id}`)
        .then((result) => { if (active) setMessages(result); })
        .catch((error: unknown) => {
          if (active) setNotice(error instanceof Error ? error.message : "Could not load this conversation.");
        });
    };
    setNotice("");
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [participant]);

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!participant || !draft.trim()) return;
    setSending(true);
    setNotice("");
    try {
      await apiRequest(`/private-messages/${participant.id}`, {
        method: "POST",
        body: JSON.stringify({ body: draft.trim() }),
      });
      setDraft("");
      await loadMessages(participant.id);
      const nextThreads = await apiRequest<Thread[]>("/private-messages");
      setThreads(nextThreads);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not send this message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="portal-panel private-message-center">
      <h2>Private messages</h2>
      <p>{user.role === "admin" ? "Only you and the selected account can see these messages." : "Private messages from the Vellise admin team."}</p>
      {user.role === "admin" && threads.length > 0 && (
        <nav className="private-message-threads" aria-label="Private conversations">
          {threads.map((thread) => (
            <button
              className={`portal-secondary${participant?.id === thread.participant.id ? " active" : ""}`}
              type="button"
              key={thread.participant.id}
              onClick={() => setParticipant(thread.participant)}
            >
              {thread.participant.name} · {thread.participant.role}
            </button>
          ))}
        </nav>
      )}
      {!participant ? (
        <p>No private conversations yet.</p>
      ) : (
        <>
          <h3 className="private-message-recipient">{participant.name} · {participant.role}</h3>
          <div className="chat-message-list" role="log" aria-live="polite">
            {messages.length === 0 ? <p>No messages yet. Start a private conversation.</p> : messages.map((message) => (
              <article className={message.sender._id === user.id ? "chat-message own" : "chat-message"} key={message._id}>
                <strong>{message.sender._id === user.id ? "You" : message.sender.name}</strong>
                <p>{message.body}</p>
                <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
              </article>
            ))}
          </div>
          <form className="chat-compose" onSubmit={(event) => void sendMessage(event)}>
            <label className="visually-hidden" htmlFor={`private-message-${participant.id}`}>Write a private message</label>
            <textarea id={`private-message-${participant.id}`} value={draft} maxLength={2000} rows={2} placeholder="Write a private message..." onChange={(event) => setDraft(event.target.value)} required />
            <button type="submit" className="portal-secondary" disabled={sending || !draft.trim()}>{sending ? "Sending..." : "Send"}</button>
          </form>
        </>
      )}
      {notice && <p className="portal-notice" role="status">{notice}</p>}
    </section>
  );
}
