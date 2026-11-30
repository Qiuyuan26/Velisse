import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import type { Account } from "./marketplaceTypes";

type UnreadCount = { count: number };

export function BuyerMessageBell({ user, onClick }: { user: Account; onClick: () => void }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function refreshUnreadCount() {
      try {
        const [orderMessages, privateMessages] = await Promise.all([
          apiRequest<UnreadCount>("/messages/unread"),
          apiRequest<UnreadCount>("/private-messages/unread"),
        ]);
        if (active) {
          setUnreadCount(orderMessages.count + privateMessages.count);
          setNotice("");
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not check unread messages.");
      }
    }

    void refreshUnreadCount();
    const timer = window.setInterval(() => void refreshUnreadCount(), 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user.id]);

  return (
    <div className="buyer-message-bell-wrap">
      <button
        className="buyer-message-bell"
        type="button"
        aria-label={`Open messages. ${unreadCount ? `${unreadCount} unread messages` : "No unread messages"}.`}
        title={unreadCount ? `${unreadCount} unread messages` : "Messages"}
        onClick={onClick}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M10 21h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        {unreadCount > 0 && <span className="buyer-message-bell-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {notice && <small className="buyer-message-bell-notice" role="status">{notice}</small>}
    </div>
  );
}
