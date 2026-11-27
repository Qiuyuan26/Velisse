import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "./api";
import type { Account, MarketplaceOrder } from "./marketplaceTypes";
import { MessageCenter } from "./OrderChat";
import { PrivateMessageCenter } from "./PrivateMessageCenter";
import { VerificationNotice } from "./VerificationNotice";

type RiderTab = "deliveries" | "done" | "messages";

const nextAction: Record<string, { status: string; label: string }> = {
  ready_for_pickup: { status: "picked_up", label: "Confirm pickup" },
  picked_up: { status: "in_transit", label: "Start delivery" },
  in_transit: { status: "delivered", label: "Mark delivered / COD collected" },
};

function locationErrorMessage(error: GeolocationPositionError) {
  if (error.code === error.PERMISSION_DENIED) {
    return "Location permission was denied. Allow location access for this site in your browser settings, then try again.";
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return "Your device could not get a GPS location. Turn on device location services and try again.";
  }
  if (error.code === error.TIMEOUT) {
    return "GPS took too long to respond. Move to an area with a clearer signal and try again.";
  }
  return "Could not get your GPS location. Allow location access and try again.";
}

export function DeliveryDashboard({ user, onSignOut }: { user: Account; onSignOut: () => void }) {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [sharingLocation, setSharingLocation] = useState(false);
  const [activeTab, setActiveTab] = useState<RiderTab>("deliveries");
  const lastLocationSent = useRef(new Map<string, number>());

  const refresh = useCallback(async () => {
    setOrders(await apiRequest<MarketplaceOrder[]>("/delivery/orders"));
  }, []);

  useEffect(() => {
    refresh().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Could not load deliveries."));
    const timer = window.setInterval(() => {
      refresh().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Could not refresh deliveries."));
    }, 10000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const activeOrderIds = orders
    .filter((order) => order.status === "picked_up" || order.status === "in_transit")
    .map((order) => order._id)
    .join(",");
  const assignedOrders = orders.filter((order) => !["delivered", "cancelled"].includes(order.status));
  const completedOrders = orders.filter((order) => order.status === "delivered");
  const activeDeliveries = assignedOrders.length;
  const completedDeliveries = completedOrders.length;

  useEffect(() => {
    if (!sharingLocation) return;
    if (!activeOrderIds) {
      setSharingLocation(false);
      setNotice("GPS sharing stopped because there are no active deliveries.");
      return;
    }
    if (!navigator.geolocation) {
      setNotice("Browser location is unavailable. Use HTTPS or localhost and allow location access.");
      setSharingLocation(false);
      return;
    }
    const orderIds = activeOrderIds.split(",");
    setNotice("Waiting for a GPS location...");
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        setNotice("GPS location found. Sharing with the buyer and seller...");
        orderIds.forEach((orderId) => {
          if (now - (lastLocationSent.current.get(orderId) ?? 0) < 12000) return;
          lastLocationSent.current.set(orderId, now);
          apiRequest<{ currentLocation: NonNullable<MarketplaceOrder["tracking"]>["currentLocation"]; locationHistory: NonNullable<MarketplaceOrder["tracking"]>["locationHistory"] }>(
            `/delivery/orders/${orderId}/location`,
            {
              method: "PATCH",
              body: JSON.stringify({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
              }),
            },
          ).then((tracking) => {
            setOrders((current) => current.map((order) =>
              order._id === orderId ? { ...order, tracking } : order,
            ));
            setNotice("Live GPS location shared with the buyer and seller.");
          }).catch((error: unknown) => {
            setNotice(error instanceof Error ? error.message : "Could not share delivery location.");
          });
        });
      },
      (error) => {
        setNotice(locationErrorMessage(error));
        setSharingLocation(false);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeOrderIds, sharingLocation]);

  async function advance(order: MarketplaceOrder) {
    const action = nextAction[order.status];
    if (!action) return;
    setBusyId(order._id);
    setNotice("");
    try {
      await apiRequest(`/delivery/orders/${order._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: action.status }),
      });
      await refresh();
      if (action.status === "delivered") setActiveTab("done");
      setNotice(action.status === "delivered" ? "Delivery completed and COD recorded." : "Delivery status updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update this delivery.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <main className="portal rider-workspace">
      <VerificationNotice user={user} />
      <header className="portal-header rider-header">
        <div><p className="eyebrow">Rider workspace</p><h1>Hello, {user.name}</h1><p className="rider-header-note">Your account is set up for assigned deliveries and seller messages.</p>{user.phone && <p className="delivery-rider-phone">Rider contact · {user.phone}</p>}</div>
        <button className="portal-secondary" type="button" onClick={onSignOut}>Sign out</button>
      </header>
      <nav className="portal-tab-nav rider-tab-nav" aria-label="Delivery rider sections">
        <button type="button" className={activeTab === "deliveries" ? "active" : ""} aria-pressed={activeTab === "deliveries"} onClick={() => setActiveTab("deliveries")}>Deliveries <span>{activeDeliveries}</span></button>
        <button type="button" className={activeTab === "done" ? "active" : ""} aria-pressed={activeTab === "done"} onClick={() => setActiveTab("done")}>Done <span>{completedDeliveries}</span></button>
        <button type="button" className={activeTab === "messages" ? "active" : ""} aria-pressed={activeTab === "messages"} onClick={() => setActiveTab("messages")}>Messages</button>
      </nav>
      {notice && <p className="portal-notice" role="status">{notice}</p>}
      {activeTab === "deliveries" && <>
      <section className="rider-summary" aria-label="Delivery summary">
        <article><span>Assigned to you</span><strong>{assignedOrders.length}</strong></article>
        <article><span>Need attention</span><strong>{activeDeliveries}</strong></article>
        <article><span>Completed</span><strong>{completedDeliveries}</strong></article>
      </section>
      <section className="location-sharing">
        <div>
          <strong>Live delivery location</strong>
          <p>{activeOrderIds.length === 0
            ? orders.some((order) => order.status === "ready_for_pickup")
              ? "Confirm pickup on an assigned delivery to enable GPS sharing."
              : "GPS sharing is available while a delivery is picked up or in transit."
            : sharingLocation
              ? "Waiting for a GPS fix. Keep this page open while you travel."
              : "Share your device location with the buyer and seller during active deliveries."}</p>
        </div>
        <button
          className={sharingLocation ? "portal-secondary stop-sharing" : "portal-secondary"}
          type="button"
          disabled={!sharingLocation && activeOrderIds.length === 0}
          aria-pressed={sharingLocation}
          onClick={() => {
            const next = !sharingLocation;
            setNotice(next ? "Requesting GPS location permission..." : "Location sharing stopped.");
            setSharingLocation(next);
          }}
        >
          {sharingLocation ? "Stop sharing" : "Share live location"}
        </button>
      </section>
      <section className="portal-panel portal-orders rider-orders-panel">
        <div className="rider-section-heading"><div><p className="eyebrow">Your route</p><h2>Assigned deliveries</h2></div><span>{assignedOrders.length} to do</span></div>
        {assignedOrders.length === 0 ? <div className="rider-empty-state"><strong>No deliveries to do</strong><p>New assignments will appear here. Completed deliveries are saved in the Done tab.</p></div> : assignedOrders.map((order) => (
          <article className="portal-order rider-order" key={order._id}>
            <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
            <div className="rider-order-grid"><div><span>Seller</span><strong>{order.seller?.storeName || "Seller"}</strong></div><div><span>Recipient</span><strong>{order.deliveryAddress.name} · {order.deliveryAddress.phone}</strong></div></div>
            <p className="rider-address">{order.deliveryAddress.addressLine}, {order.deliveryAddress.city}, {order.deliveryAddress.region} {order.deliveryAddress.postalCode}</p>
            <p>{order.items.map((item) => `${item.name}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`).join(", ")} · Collect PHP {order.total.toFixed(2)} COD</p>
            {order.estimatedDeliveryAt && <p>Estimated delivery · {new Date(order.estimatedDeliveryAt).toLocaleString()}</p>}
            {nextAction[order.status] && <button className="button button-dark rider-action" type="button" disabled={busyId === order._id} onClick={() => void advance(order)}>{busyId === order._id ? "Updating..." : nextAction[order.status].label}</button>}
          </article>
        ))}
      </section>
      </>}
      {activeTab === "done" && <section className="portal-panel portal-orders rider-orders-panel">
        <div className="rider-section-heading"><div><p className="eyebrow">Completed route</p><h2>Done deliveries</h2></div><span>{completedOrders.length} completed</span></div>
        {completedOrders.length === 0 ? <div className="rider-empty-state"><strong>No completed deliveries yet</strong><p>Once you mark a delivery as delivered, it will appear here.</p></div> : completedOrders.map((order) => {
          const completedAt = order.statusHistory?.find((item) => item.status === "delivered")?.occurredAt;
          return <article className="portal-order rider-order rider-done-order" key={order._id}>
            <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className="status-pill status-delivered">Done</span></div>
            <div className="rider-order-grid"><div><span>Seller</span><strong>{order.seller?.storeName || "Seller"}</strong></div><div><span>Recipient</span><strong>{order.deliveryAddress.name} · {order.deliveryAddress.phone}</strong></div></div>
            <p className="rider-address">{order.deliveryAddress.addressLine}, {order.deliveryAddress.city}, {order.deliveryAddress.region} {order.deliveryAddress.postalCode}</p>
            <p>{order.items.map((item) => `${item.name}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`).join(", ")} · COD PHP {order.total.toFixed(2)} collected</p>
            {completedAt && <p>Completed · {new Date(completedAt).toLocaleString()}</p>}
          </article>;
        })}
      </section>}
      {activeTab === "messages" && <><PrivateMessageCenter user={user} /><MessageCenter orders={orders} user={user} /></>}
    </main>
  );
}
