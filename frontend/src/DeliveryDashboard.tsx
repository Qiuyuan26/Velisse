import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "./api";
import type { Account, MarketplaceOrder } from "./marketplaceTypes";

const nextAction: Record<string, { status: string; label: string }> = {
  ready_for_pickup: { status: "picked_up", label: "Confirm pickup" },
  picked_up: { status: "in_transit", label: "Start delivery" },
  in_transit: { status: "delivered", label: "Mark delivered / COD collected" },
};

export function DeliveryDashboard({ user, onExit }: { user: Account; onExit: () => void }) {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [sharingLocation, setSharingLocation] = useState(false);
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

  useEffect(() => {
    if (!sharingLocation) return;
    if (!navigator.geolocation) {
      setNotice("Live location requires a browser with geolocation support.");
      setSharingLocation(false);
      return;
    }
    const orderIds = activeOrderIds ? activeOrderIds.split(",") : [];
    if (orderIds.length === 0) return;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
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
          }).catch((error: unknown) => {
            setNotice(error instanceof Error ? error.message : "Could not share delivery location.");
          });
        });
      },
      (error) => {
        setNotice(`Location sharing failed: ${error.message}`);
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
      setNotice(action.status === "delivered" ? "Delivery completed and COD recorded." : "Delivery status updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update this delivery.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <main className="portal">
      <header className="portal-header">
        <div><p className="eyebrow">Delivery desk</p><h1>Hello, {user.name}</h1></div>
        <button className="portal-secondary" type="button" onClick={onExit}>Back to storefront</button>
      </header>
      {notice && <p className="portal-notice" role="status">{notice}</p>}
      <section className="location-sharing">
        <div>
          <strong>Live delivery location</strong>
          <p>Share your GPS location with the buyer and seller during active deliveries. Browser permission is required.</p>
        </div>
        <button
          className={sharingLocation ? "portal-secondary stop-sharing" : "portal-secondary"}
          type="button"
          disabled={!sharingLocation && activeOrderIds.length === 0}
          aria-pressed={sharingLocation}
          onClick={() => {
            setNotice("");
            setSharingLocation((current) => !current);
          }}
        >
          {sharingLocation ? "Stop sharing" : "Share live location"}
        </button>
      </section>
      <section className="portal-panel portal-orders">
        <h2>Assigned deliveries <span>({orders.length})</span></h2>
        {orders.length === 0 ? <p>No deliveries assigned yet.</p> : orders.map((order) => (
          <article className="portal-order" key={order._id}>
            <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
            <p>From {order.seller?.storeName || "Seller"} · For {order.deliveryAddress.name} · {order.deliveryAddress.phone}</p>
            <p>{order.deliveryAddress.addressLine}, {order.deliveryAddress.city}, {order.deliveryAddress.region} {order.deliveryAddress.postalCode}</p>
            <p>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")} · Collect ${order.total.toFixed(2)} COD</p>
            {order.estimatedDeliveryAt && <p>Estimated delivery: {new Date(order.estimatedDeliveryAt).toLocaleString()}</p>}
            {nextAction[order.status] && <button className="button button-dark" type="button" disabled={busyId === order._id} onClick={() => void advance(order)}>{busyId === order._id ? "Updating..." : nextAction[order.status].label}</button>}
          </article>
        ))}
      </section>
    </main>
  );
}
