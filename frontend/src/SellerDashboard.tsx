import { useCallback, useEffect, useState } from "react";
import { apiRequest, assetUrl } from "./api";
import type { Account, Category, MarketplaceOrder, ProductVariant } from "./marketplaceTypes";
import { DeliveryProgress } from "./DeliveryProgress";
import { MessageCenter, OrderChat } from "./OrderChat";
import { PrivateMessageCenter } from "./PrivateMessageCenter";
import { VerificationNotice } from "./VerificationNotice";

type SellerProduct = {
  _id: string;
  name: string;
  description: string;
  category: Category;
  price: number;
  stock: number;
  image: string;
  images?: string[];
  variants?: ProductVariant[];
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
type SellerTab = "analytics" | "listing" | "add-product" | "messages" | "delivery-progress";
type VariantDraft = { id: number; name: string };

const categories: Category[] = ["Face", "Lips", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters", "Tools"];
const sellerTabs: Array<{ id: SellerTab; label: string }> = [
  { id: "analytics", label: "Analytics" },
  { id: "listing", label: "Listing" },
  { id: "add-product", label: "Add a new Product" },
  { id: "messages", label: "Messages" },
  { id: "delivery-progress", label: "Delivery Progress" },
];

function toLocalDateTimeInput(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

export function SellerDashboard({ user, onSignOut }: { user: Account; onSignOut: () => void }) {
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [dispatchAgents, setDispatchAgents] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<SellerTab>("analytics");
  const [performanceProduct, setPerformanceProduct] = useState("all");
  const [variantsEnabled, setVariantsEnabled] = useState(false);
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([]);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const performanceProducts = analytics?.bestSellers ?? [];
  const chartProducts = performanceProduct === "all"
    ? performanceProducts
    : performanceProducts.filter((product) => product.name === performanceProduct);
  const maxProductRevenue = Math.max(1, ...chartProducts.map((product) => product.revenue));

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
      if (variantsEnabled) {
        const names = formData.getAll("variantName").map(String);
        const stocks = formData.getAll("variantStock").map(String);
        formData.delete("variantName");
        formData.delete("variantStock");
        formData.delete("image");
        formData.append("variants", JSON.stringify(names.map((name, index) => ({ name, stock: stocks[index] }))));
      }
      await apiRequest<SellerProduct>("/seller/products", { method: "POST", body: formData });
      form.reset();
      setVariantsEnabled(false);
      setVariantDrafts([]);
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

  async function updateProduct(event: React.FormEvent<HTMLFormElement>, product: SellerProduct) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const image = formData.get("image");
    if (image instanceof File && image.size === 0) formData.delete("image");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest<SellerProduct>(`/seller/products/${product._id}`, {
        method: "PATCH",
        body: formData,
      });
      setEditingProductId(null);
      await refresh();
      setNotice(`${product.name} updated.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update this product.");
    } finally {
      setBusy(false);
    }
  }

  async function updateVariantStock(product: SellerProduct, variant: ProductVariant, stock: number) {
    setNotice("");
    try {
      await apiRequest<SellerProduct>(`/seller/products/${product._id}/variants/${variant._id}`, {
        method: "PATCH",
        body: JSON.stringify({ stock }),
      });
      await refresh();
      setNotice(`${product.name} · ${variant.name} stock updated.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update shade stock.");
    }
  }

  async function updateVariantImage(event: React.FormEvent<HTMLFormElement>, product: SellerProduct, variant: ProductVariant) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setNotice("");
    setBusy(true);
    try {
      await apiRequest<SellerProduct>(`/seller/products/${product._id}/variants/${variant._id}/image`, {
        method: "PATCH",
        body: formData,
      });
      await refresh();
      setNotice(`${product.name} · ${variant.name} photo updated.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update this shade photo.");
    } finally {
      setBusy(false);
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
    <main className="seller-studio">
      <aside className="seller-sidebar">
        <div className="seller-sidebar-brand">
          <span className="wordmark">vellise<span>.</span></span>
          <strong>{user.storeName || user.name}</strong>
          <small>Seller studio</small>
        </div>
        <nav className="seller-sidebar-nav" aria-label="Seller studio">
          {sellerTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={activeTab === tab.id ? "active" : ""}
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
              {tab.id === "listing" && <small>{products.length}</small>}
              {tab.id === "delivery-progress" && <small>{orders.filter((order) => !["delivered", "cancelled"].includes(order.status)).length}</small>}
            </button>
          ))}
        </nav>
        <div className="seller-sidebar-footer">
          <span>{user.name}</span>
          <button type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </aside>

      <div className="seller-content">
        <VerificationNotice user={user} />
        <header className="portal-header">
          <div>
            <p className="eyebrow">{user.storeName || "Your store"}</p>
            <h1>{sellerTabs.find((tab) => tab.id === activeTab)?.label}</h1>
            <p className="seller-page-subtitle">Manage your products, orders, and customer conversations.</p>
          </div>
          <div className="seller-header-actions"><span className="seller-account-label">Signed in as {user.name}</span></div>
        </header>
        {notice && <p className="portal-notice" role="status">{notice}</p>}

        {activeTab === "analytics" && (
          <>
            {orders.some((order) => order.paymentMethod !== "cash_on_delivery" && order.paymentStatus === "paid") && <section className="portal-panel seller-payment-summary"><div><h2>Online payments</h2><p>Verified payments from GCash orders</p></div><strong>PHP {orders.filter((order) => order.paymentMethod !== "cash_on_delivery" && order.paymentStatus === "paid" && order.sellerPayoutStatus === "pending").reduce((sum, order) => sum + (order.sellerPayoutAmount ?? 0), 0).toFixed(2)}</strong><small>Pending seller settlement · payout is not automatic</small></section>}
            <section className="portal-metrics seller-metrics" aria-label="Store analytics">
              {[
                ["Sales", `PHP ${(analytics?.revenue ?? 0).toFixed(2)}`],
                ["Orders", analytics?.totalOrders ?? 0],
                ["Delivered", analytics?.deliveredOrders ?? 0],
                ["Open orders", analytics?.openOrders ?? 0],
                ["Units in stock", analytics?.unitsInStock ?? 0],
              ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}
            </section>
            <section className="portal-panel seller-analytics-panel">
              <div className="performance-chart-heading">
                <div>
                  <h2>Product performance</h2>
                  <p>Revenue and units from delivered orders</p>
                </div>
                <label>Products
                  <select value={performanceProduct} onChange={(event) => setPerformanceProduct(event.target.value)}>
                    <option value="all">All products</option>
                    {performanceProducts.map((product) => <option key={product.name} value={product.name}>{product.name}</option>)}
                  </select>
                </label>
              </div>
              {chartProducts.length ? (
                <>
                  <div className="performance-chart" aria-label="Revenue by product chart">
                  {chartProducts.map((product) => (
                    <div className="performance-chart-row" key={product.name}>
                      <div className="performance-chart-label">
                        <strong>{product.name}</strong>
                        <span>{product.unitsSold} {product.unitsSold === 1 ? "unit" : "units"} · PHP {product.revenue.toFixed(2)}</span>
                      </div>
                      <div className="performance-chart-track" aria-hidden="true">
                        <span style={{ width: `${Math.max(3, (product.revenue / maxProductRevenue) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                </>
              ) : <p>No completed sales to show yet.</p>}
            </section>
          </>
        )}

        {activeTab === "listing" && (
          <section className="portal-panel">
            <h2>Your inventory <span>({products.length})</span></h2>
            {products.length === 0 ? <p>No products yet. Add your first product to start selling.</p> : (
              <div className="portal-product-list">
                {products.map((product) => (
                  <article className="portal-product" key={product._id}>
                    <img src={assetUrl(product.image)} alt="" />
                    <div className="seller-product-description">
                      <strong>{product.name}</strong>
                      <span>PHP {product.price.toFixed(2)} · {product.category}</span>
                      {product.variants?.length ? <div className="variant-inventory">{product.variants.map((variant) => (
                        <div className="variant-inventory-item" key={variant._id}>
                          <form className="variant-stock-form" onSubmit={(event) => {
                            event.preventDefault();
                            const input = new FormData(event.currentTarget).get("stock");
                            if (typeof input === "string" && /^\d{1,6}$/.test(input)) void updateVariantStock(product, variant, Number(input));
                            else setNotice("Shade stock must be a whole number between 0 and 100000.");
                          }}>
                            <img src={assetUrl(variant.image)} alt="" />
                            <strong>{variant.name}</strong>
                            <label className="visually-hidden" htmlFor={`stock-${variant._id}`}>Stock for {variant.name}</label>
                            <input id={`stock-${variant._id}`} name="stock" type="number" min="0" max="100000" defaultValue={variant.stock} />
                            <button type="submit" className="portal-secondary">Save stock</button>
                          </form>
                          <form className="variant-image-form" onSubmit={(event) => void updateVariantImage(event, product, variant)}>
                            <label>Replace shade photo<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
                            <button type="submit" className="portal-secondary" disabled={busy}>{busy ? "Saving..." : "Save photo"}</button>
                          </form>
                        </div>
                      ))}</div> : null}
                    </div>
                    <div className="seller-product-actions">
                      {!product.variants?.length && <form className="stock-form" onSubmit={(event) => {
                        event.preventDefault();
                        const input = new FormData(event.currentTarget).get("stock");
                        if (typeof input === "string" && /^\d{1,6}$/.test(input)) void updateStock(product, Number(input));
                        else setNotice("Stock must be a whole number between 0 and 100000.");
                      }}>
                        <label className="visually-hidden" htmlFor={`stock-${product._id}`}>Stock for {product.name}</label>
                        <input id={`stock-${product._id}`} name="stock" type="number" min="0" max="100000" defaultValue={product.stock} />
                        <button type="submit" className="portal-secondary">Save</button>
                      </form>}
                      <button type="button" className="portal-secondary" onClick={() => setEditingProductId(editingProductId === product._id ? null : product._id)}>{editingProductId === product._id ? "Close edit" : "Edit"}</button>
                      <button type="button" className="portal-secondary" onClick={() => void removeProduct(product)}>Remove</button>
                    </div>
                    {editingProductId === product._id && <form className="portal-form seller-product-edit-form" onSubmit={(event) => void updateProduct(event, product)}>
                      <label>Product name<input name="name" minLength={2} maxLength={100} defaultValue={product.name} required /></label>
                      <label>Description<textarea name="description" minLength={5} maxLength={1000} defaultValue={product.description} required /></label>
                      <div className="portal-form-row">
                        <label>Category<select name="category" defaultValue={categories.includes(product.category) ? product.category : ""} required><option value="" disabled>Select a category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
                        <label>Price (PHP)<input name="price" type="number" min="0.01" max="100000" step="0.01" defaultValue={product.price} required /></label>
                      </div>
                      <div className="seller-product-photo-preview">
                        <div><span>Main photo</span><img src={assetUrl(product.image)} alt="" /></div>
                        {[...new Set((product.images ?? []).filter((image) => image !== product.image && !product.variants?.some((variant) => variant.image === image)))].map((image) => (
                          <div key={image}><span>Additional photo</span><img src={assetUrl(image)} alt="" /></div>
                        ))}
                      </div>
                      <label>Replace main photo (optional)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
                      <label>Replace additional photos (optional, selecting photos replaces the current additional photos)<input name="galleryImages" type="file" accept="image/jpeg,image/png,image/webp" multiple /></label>
                      <label className="seller-clear-gallery"><input name="clearGalleryImages" type="checkbox" value="true" />Remove all additional photos</label>
                      <div className="seller-product-edit-actions">
                        <button className="button button-dark" type="submit" disabled={busy}>{busy ? "Saving..." : "Save changes"}</button>
                        <button className="portal-secondary" type="button" disabled={busy} onClick={() => setEditingProductId(null)}>Cancel</button>
                      </div>
                    </form>}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "add-product" && (
          <section className="portal-panel seller-add-product">
            <h2>Add a new Product</h2>
            <p>Upload JPEG, PNG, or WebP images up to 5 MB each. Add up to 8 extra product photos, and give each shade its own photo and stock.</p>
            <form className="portal-form" onSubmit={submitProduct}>
              <label>Product name<input name="name" minLength={2} maxLength={100} required /></label>
              <label>Description<textarea name="description" minLength={5} maxLength={1000} required /></label>
              <label>More product photos (optional)<input name="galleryImages" type="file" accept="image/jpeg,image/png,image/webp" multiple /></label>
              <label>Category<select name="category" required defaultValue=""><option value="" disabled>Select a category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <div className="portal-form-row">
                <label>Price (PHP)<input name="price" type="number" min="0.01" max="100000" step="0.01" required /></label>
                {!variantsEnabled && <label>Initial stock<input name="stock" type="number" min="0" max="100000" step="1" required /></label>}
              </div>
              <label className="variant-toggle"><input type="checkbox" checked={variantsEnabled} onChange={(event) => {
                const enabled = event.target.checked;
                setVariantsEnabled(enabled);
                setVariantDrafts(enabled ? [{ id: Date.now(), name: "Shade 1" }] : []);
              }} /><span>This product has shade/options</span></label>
              {variantsEnabled ? <div className="product-variant-editor"><div className="product-variant-editor-heading"><strong>Shade options</strong><span>Each option has its own photo and stock.</span></div>{variantDrafts.map((variant, index) => <fieldset className="product-variant-fieldset" key={variant.id}>
                <legend>Option {index + 1}</legend>
                <label>Shade name<input name="variantName" minLength={1} maxLength={40} defaultValue={variant.name} placeholder={`Shade ${index + 1}`} required /></label>
                <div className="portal-form-row"><label>Stock<input name="variantStock" type="number" min="0" max="100000" step="1" defaultValue="0" required /></label><label>Shade image<input name="variantImages" type="file" accept="image/jpeg,image/png,image/webp" required /></label></div>
                <button className="portal-secondary variant-remove-button" type="button" disabled={variantDrafts.length === 1} onClick={() => setVariantDrafts((items) => items.filter((item) => item.id !== variant.id))}>Remove option</button>
              </fieldset>)}<button className="portal-secondary variant-add-button" type="button" disabled={variantDrafts.length >= 8} onClick={() => setVariantDrafts((items) => [...items, { id: Date.now() + items.length, name: `Shade ${items.length + 1}` }])}>+ Add another shade</button></div>
                : <label>Product image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required /></label>}
              <button className="button button-dark" type="submit" disabled={busy}>{busy ? "Saving..." : "Add product"}</button>
            </form>
          </section>
        )}

        {activeTab === "messages" && <><PrivateMessageCenter user={user} /><MessageCenter orders={orders} user={user} /></>}

        {activeTab === "delivery-progress" && (
          <section className="portal-panel portal-orders">
            <h2>Delivery Progress</h2>
            {orders.length === 0 ? <p>No orders yet.</p> : orders.map((order) => (
              <article className="portal-order" key={order._id}>
                <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
                <p>{order.customer?.name || "Customer"} · {order.items.map((item) => `${item.name}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`).join(", ")}</p>
                <p>{order.deliveryAddress.addressLine}, {order.deliveryAddress.city}, {order.deliveryAddress.region} {order.deliveryAddress.postalCode} · Items PHP {order.subtotal.toFixed(2)} · Delivery PHP {order.deliveryFee.toFixed(2)} · PHP {order.total.toFixed(2)} COD</p>
                {order.voucherCode && (order.discountAmount ?? 0) > 0 && (
                  <p>Voucher {order.voucherCode}: −PHP {(order.discountAmount ?? 0).toFixed(2)}</p>
                )}
                <p>Estimated delivery: {order.estimatedDeliveryAt
                  ? new Date(order.estimatedDeliveryAt).toLocaleString()
                  : order.status === "placed"
                    ? "Set when approving this order"
                    : "Not available"}</p>
                <p>Delivery rider: {order.deliveryAgent?.name || "Not assigned yet"}{order.deliveryAgent?.phone ? ` · ${order.deliveryAgent.phone}` : ""}</p>
                <DeliveryProgress
                  status={order.status}
                  statusHistory={order.statusHistory}
                  locations={order.tracking?.locationHistory}
                  deliveryAddress={order.deliveryAddress}
                />
                {order.status !== "cancelled" && <OrderChat orderId={order._id} user={user} order={order} />}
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
        )}
      </div>
    </main>
  );
}
