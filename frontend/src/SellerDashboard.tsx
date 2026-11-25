import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api";
import type { Account, Category, MarketplaceOrder } from "./marketplaceTypes";
import { DeliveryProgress } from "./DeliveryProgress";
import { OrderChat } from "./OrderChat";

type SellerProduct = {
  _id: string;
  name: string;
  category: Category;
  price: number;
  stock: number;
  image: string;
};

type Agent = { _id: string; name: string; email: string };
type Analytics = {
  totalOrders: number;
  deliveredOrders: number;
  openOrders: number;
  revenue: number;
  activeProducts?: number;
  unitsInStock?: number;
  bestSellers: Array<{ name: string; unitsSold: number; revenue: number }>;
};

const categories: Category[] = ["Face", "Lips", "Eyes", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters", "Tools"];

function toLocalDateTimeInput(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

export function SellerDashboard({ user, onExit }: { user: Account; onExit: () => void }) {
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [dispatchAgents, setDispatchAgents] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [nextProducts, nextOrders, nextAgents, nextAnalytics] = await Promise.all([
      apiRequest<SellerProduct[]>("/seller/products"),
      apiRequest<MarketplaceOrder[]>("/seller/orders"),
      apiRequest<Agent[]>("/seller/delivery-agents"),
      apiRequest<Analytics>("/seller/analytics"),
    ]);
    setProducts(nextProducts);
    setOrders(nextOrders);
    setAgents(nextAgents);
    setAnalytics(nextAnalytics);
  }, []);

  const refreshOrders = useCallback(async () => {
    setOrders(await apiRequest<MarketplaceOrder[]>("/seller/orders"));
  }, []);

  useEffect(() => {
    refresh().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Could not load seller data."));
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      refreshOrders().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Could not refresh orders."));
    }, 10000);
    return () => window.clearInterval(timer);
  }, [refreshOrders]);

  async function submitProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setNotice("");
    setBusy(true);
    try {
      const formData = new FormData(form);
      await apiRequest<SellerProduct>("/seller/products", { method: "POST", body: formData });
      form.reset();
      await refresh();
      setNotice("Product added to your store.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save product.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStock(product: SellerProduct, stock: number) {
    setNotice("");
    try {
      await apiRequest<SellerProduct>(`/seller/products/${product._id}`, {
        method: "PATCH",
        body: JSON.stringify({ stock }),
      });
      await refresh();
      setNotice(`${product.name} stock updated.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update stock.");
    }
  }

  async function removeProduct(product: SellerProduct) {
    if (!window.confirm(`Remove ${product.name} from your storefront?`)) return;
    setNotice("");
    try {
      await apiRequest(`/seller/products/${product._id}`, { method: "DELETE" });
      await refresh();
      setNotice("Product removed from your storefront.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove this product.");
    }
  }

  async function updateOrder(order: MarketplaceOrder, action: "confirm" | "dispatch", estimatedDeliveryAt?: string) {
    setNotice("");
    const agentId = dispatchAgents[order._id];
    if (action === "dispatch" && !agentId) {
      setNotice("Choose a delivery agent before dispatching this order.");
      return;
    }
    if (action === "confirm" && !estimatedDeliveryAt) {
      setNotice("Choose an estimated delivery date and time before approving the order.");
      return;
    }
    try {
      await apiRequest(`/seller/orders/${order._id}/${action}`, {
        method: "PATCH",
        body: JSON.stringify(
          action === "dispatch" ? { deliveryAgentId: agentId } : { estimatedDeliveryAt },
        ),
      });
      await refresh();
      setNotice(action === "confirm" ? "Order approved and delivery estimate saved." : "Order handed off for pickup.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update the order.");
    }
  }

  return (
    <main className="portal">
      <header className="portal-header">
        <div><p className="eyebrow">Seller studio</p><h1>{user.storeName || user.name}</h1></div>
        <button className="portal-secondary" type="button" onClick={onExit}>Back to storefront</button>
      </header>
      {notice && <p className="portal-notice" role="status">{notice}</p>}

      <section className="portal-metrics" aria-label="Store analytics">
        {[
          ["Sales", `$${(analytics?.revenue ?? 0).toFixed(2)}`],
          ["Orders", analytics?.totalOrders ?? 0],
          ["Delivered", analytics?.deliveredOrders ?? 0],
          ["Open orders", analytics?.openOrders ?? 0],
          ["Units in stock", analytics?.unitsInStock ?? 0],
        ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </section>

      <div className="portal-columns">
        <section className="portal-panel">
          <h2>Add a product</h2>
          <p>Upload a JPEG, PNG, or WebP image (up to 5 MB).</p>
          <form className="portal-form" onSubmit={submitProduct}>
            <label>Product name<input name="name" minLength={2} maxLength={100} required /></label>
            <label>Description<textarea name="description" minLength={5} maxLength={1000} required /></label>
            <label>Category<select name="category" required defaultValue=""><option value="" disabled>Select a category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
            <div className="portal-form-row">
              <label>Price (USD)<input name="price" type="number" min="0.01" max="100000" step="0.01" required /></label>
              <label>Initial stock<input name="stock" type="number" min="0" max="100000" step="1" required /></label>
            </div>
            <label>Product image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
            <button className="button button-dark" type="submit" disabled={busy}>{busy ? "Saving..." : "Add product"}</button>
          </form>
        </section>

        <section className="portal-panel">
          <h2>Your inventory <span>({products.length})</span></h2>
          {products.length === 0 ? <p>No products yet. Add your first product to start selling.</p> : (
            <div className="portal-product-list">
              {products.map((product) => (
                <article className="portal-product" key={product._id}>
                  <img src={product.image} alt="" />
                  <div><strong>{product.name}</strong><span>${product.price.toFixed(2)} · {product.category}</span></div>
                  <div className="seller-product-actions">
                    <form className="stock-form" onSubmit={(event) => {
                      event.preventDefault();
                      const input = new FormData(event.currentTarget).get("stock");
                      if (typeof input === "string" && /^\d{1,6}$/.test(input)) void updateStock(product, Number(input));
                      else setNotice("Stock must be a whole number between 0 and 100000.");
                    }}>
                      <label className="visually-hidden" htmlFor={`stock-${product._id}`}>Stock for {product.name}</label>
                      <input id={`stock-${product._id}`} name="stock" type="number" min="0" max="100000" defaultValue={product.stock} />
                      <button type="submit" className="portal-secondary">Save</button>
                    </form>
                    <button type="button" className="portal-secondary" onClick={() => void removeProduct(product)}>Remove</button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {analytics?.bestSellers?.length ? (
            <div className="best-sellers"><h3>Top sellers</h3>{analytics.bestSellers.map((item) => <p key={item.name}>{item.name}<span>{item.unitsSold} sold · ${item.revenue.toFixed(2)}</span></p>)}</div>
          ) : null}
        </section>
      </div>

      <section className="portal-panel portal-orders">
        <h2>Orders and dispatch</h2>
        {orders.length === 0 ? <p>No orders yet.</p> : orders.map((order) => (
          <article className="portal-order" key={order._id}>
            <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
            <p>{order.customer?.name || "Customer"} · {order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>
            <p>{order.deliveryAddress.addressLine}, {order.deliveryAddress.city}, {order.deliveryAddress.region} {order.deliveryAddress.postalCode} · ${order.total.toFixed(2)} COD</p>
            <p>Estimated delivery: {order.estimatedDeliveryAt
              ? new Date(order.estimatedDeliveryAt).toLocaleString()
              : order.status === "placed"
                ? "Set when approving this order"
                : "Not available"}</p>
            <p>Delivery rider: {order.deliveryAgent?.name || "Not assigned yet"}</p>
            <DeliveryProgress
              status={order.status}
              statusHistory={order.statusHistory}
              locations={order.tracking?.locationHistory}
            />
            {order.status !== "cancelled" && <OrderChat orderId={order._id} user={user} />}
            {order.status === "placed" && (
              <form className="seller-eta-form" onSubmit={(event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                const localEstimate = formData.get("estimatedDeliveryAt");
                if (typeof localEstimate !== "string" || !localEstimate) {
                  setNotice("Choose an estimated delivery date and time.");
                  return;
                }
                const estimate = new Date(localEstimate);
                if (!Number.isFinite(estimate.getTime())) {
                  setNotice("Choose a valid estimated delivery date and time.");
                  return;
                }
                void updateOrder(order, "confirm", estimate.toISOString());
              }}>
                <label>Estimated delivery date and time
                  <input
                    type="datetime-local"
                    name="estimatedDeliveryAt"
                    min={toLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000))}
                    max={toLocalDateTimeInput(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))}
                    required
                  />
                </label>
                <button className="portal-secondary" type="submit">Approve order</button>
              </form>
            )}
            {order.status === "confirmed" && (
              <div className="dispatch-controls">
                <label>Delivery agent<select value={dispatchAgents[order._id] || ""} onChange={(event) => setDispatchAgents((current) => ({ ...current, [order._id]: event.target.value }))}>
                  <option value="">Select an agent</option>{agents.map((agent) => <option value={agent._id} key={agent._id}>{agent.name} · {agent.email}</option>)}
                </select></label>
                <button className="portal-secondary" type="button" onClick={() => void updateOrder(order, "dispatch")}>Hand off for pickup</button>
              </div>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}
