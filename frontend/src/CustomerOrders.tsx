import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import { DeliveryProgress } from "./DeliveryProgress";
import { OrderChat } from "./OrderChat";
import type { Account, MarketplaceOrder } from "./marketplaceTypes";

export function CustomerOrders({ user, onExit }: { user: Account; onExit: () => void }) {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = () => {
      apiRequest<MarketplaceOrder[]>("/orders")
        .then((result) => { if (active) setOrders(result); })
        .catch((error: unknown) => {
          if (active) setNotice(error instanceof Error ? error.message : "Could not load your orders.");
        });
    };
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  async function cancel(order: MarketplaceOrder) {
    setNotice("");
    try {
      await apiRequest(`/orders/${order._id}/cancel`, { method: "PATCH" });
      setOrders((current) => current.map((item) => item._id === order._id ? { ...item, status: "cancelled" } : item));
      setNotice("Order cancelled.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not cancel this order.");
    }
  }

  return (
    <main className="portal">
      <header className="portal-header">
        <div><p className="eyebrow">Your orders</p><h1>Order tracking</h1></div>
        <button className="portal-secondary" type="button" onClick={onExit}>Back to storefront</button>
      </header>
      {notice && <p className="portal-notice" role="status">{notice}</p>}
      <section className="portal-panel portal-orders">
        {orders.length === 0 ? <p>No orders yet. Your placed orders will appear here.</p> : orders.map((order) => (
          <article className="portal-order" key={order._id}>
            <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
            <p>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>
            <p>Seller: {order.seller?.storeName || "Store"} · {new Date(order.createdAt).toLocaleDateString()}</p>
            <p>${order.total.toFixed(2)} · Cash on delivery · Payment {order.paymentStatus}</p>
            <p>Delivery address: {order.deliveryAddress.name}, {order.deliveryAddress.addressLine}, {order.deliveryAddress.city}, {order.deliveryAddress.region} {order.deliveryAddress.postalCode} · {order.deliveryAddress.phone}</p>
            <p>Estimated delivery: {order.estimatedDeliveryAt
              ? new Date(order.estimatedDeliveryAt).toLocaleString()
              : order.status === "placed"
                ? "Waiting for seller approval and an estimate"
                : "Estimate not available"}</p>
            <p>Delivery rider: {order.deliveryAgent?.name || "Waiting for seller to assign a rider"}</p>
            <DeliveryProgress
              status={order.status}
              statusHistory={order.statusHistory}
              locations={order.tracking?.locationHistory}
            />
            {order.status !== "cancelled" && <OrderChat orderId={order._id} user={user} />}
            {order.status === "placed" && <button className="portal-secondary" type="button" onClick={() => void cancel(order)}>Cancel order</button>}
          </article>
        ))}
      </section>
    </main>
  );
}
