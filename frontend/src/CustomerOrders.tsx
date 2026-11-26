import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import { DeliveryProgress } from "./DeliveryProgress";
import { MessageCenter, OrderChat } from "./OrderChat";
import { ReportAccount } from "./ReportAccount";
import type { Account, CustomerProfile, MarketplaceOrder, ShippingAddress } from "./marketplaceTypes";

type CustomerTab = "profile" | "delivery" | "messages";

function emptyShippingAddress(name: string): ShippingAddress {
  return { name, phone: "", addressLine: "", city: "", region: "", postalCode: "" };
}

export function CustomerOrders({
  user,
  onExit,
  initialTab = "delivery",
  onShippingAddressSaved,
}: {
  user: Account;
  onExit: () => void;
  initialTab?: CustomerTab;
  onShippingAddressSaved?: (address: ShippingAddress) => void;
}) {
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [activeTab, setActiveTab] = useState<CustomerTab>(initialTab);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [shippingAddress, setShippingAddress] = useState<ShippingAddress>(() => emptyShippingAddress(user.name));
  const [profileSaving, setProfileSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<CustomerProfile>("/profile")
      .then((result) => {
        if (!active) return;
        setProfile(result);
        setShippingAddress(result.shippingAddress ?? emptyShippingAddress(user.name));
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load your profile.");
      });
    return () => { active = false; };
  }, [user.id, user.name]);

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

  async function saveShippingAddress(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setProfileSaving(true);
    try {
      const updatedProfile = await apiRequest<CustomerProfile>("/profile/shipping-address", {
        method: "PATCH",
        body: JSON.stringify({ shippingAddress }),
      });
      setProfile(updatedProfile);
      if (updatedProfile.shippingAddress) {
        setShippingAddress(updatedProfile.shippingAddress);
        onShippingAddressSaved?.(updatedProfile.shippingAddress);
      }
      setNotice("Shipping address saved to your profile.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save your shipping address.");
    } finally {
      setProfileSaving(false);
    }
  }

  function updateAddress(field: keyof ShippingAddress, value: string) {
    setShippingAddress((current) => ({ ...current, [field]: value }));
  }

  return (
    <main className="portal">
      <header className="portal-header">
        <div><p className="eyebrow">Your account</p><h1>{activeTab === "profile" ? "My Profile" : activeTab === "messages" ? "Messages" : "Delivery"}</h1></div>
        <button className="portal-secondary" type="button" onClick={onExit}>Back to storefront</button>
      </header>
      {notice && <p className="portal-notice" role="status">{notice}</p>}
      <nav className="portal-tab-nav" aria-label="Your account sections">
        <button type="button" className={activeTab === "profile" ? "active" : ""} aria-pressed={activeTab === "profile"} onClick={() => setActiveTab("profile")}>Profile</button>
        <button type="button" className={activeTab === "delivery" ? "active" : ""} aria-pressed={activeTab === "delivery"} onClick={() => setActiveTab("delivery")}>Delivery</button>
        <button type="button" className={activeTab === "messages" ? "active" : ""} aria-pressed={activeTab === "messages"} onClick={() => setActiveTab("messages")}>Messages</button>
      </nav>
      {activeTab === "profile" && (
        <div className="customer-profile-grid">
          <section className="portal-panel">
            <h2>Account details</h2>
            <div className="profile-details">
              <div><span>Name</span><strong>{profile?.name ?? user.name}</strong></div>
              <div><span>Email</span><strong>{profile?.email ?? user.email}</strong></div>
              <div><span>Account type</span><strong>Buyer</strong></div>
            </div>
          </section>
          <section className="portal-panel">
            <h2>Shipping address</h2>
            <p>Add or update the address used for your deliveries.</p>
            <form className="profile-address-form" onSubmit={(event) => void saveShippingAddress(event)}>
              <label>Recipient name<input value={shippingAddress.name} onChange={(event) => updateAddress("name", event.target.value)} minLength={2} maxLength={80} required /></label>
              <label>Phone number<input type="tel" value={shippingAddress.phone} onChange={(event) => updateAddress("phone", event.target.value)} pattern="\\+?[0-9][0-9\\s()\\-]{6,19}" title="Enter a valid phone number" required /></label>
              <label>Street address<input value={shippingAddress.addressLine} onChange={(event) => updateAddress("addressLine", event.target.value)} minLength={5} maxLength={200} required /></label>
              <div className="portal-form-row">
                <label>City<input value={shippingAddress.city} onChange={(event) => updateAddress("city", event.target.value)} minLength={2} maxLength={80} required /></label>
                <label>Region<input value={shippingAddress.region} onChange={(event) => updateAddress("region", event.target.value)} minLength={2} maxLength={80} required /></label>
              </div>
              <label>Postal code<input value={shippingAddress.postalCode} onChange={(event) => updateAddress("postalCode", event.target.value)} minLength={3} maxLength={12} pattern="(?=.*[A-Za-z0-9])[A-Za-z0-9 -]{3,12}" required /></label>
              <button className="button button-dark" type="submit" disabled={profileSaving}>{profileSaving ? "Saving..." : "Save shipping address"}</button>
            </form>
          </section>
        </div>
      )}
      {activeTab === "delivery" && (
        <section className="portal-panel portal-orders">
          {orders.length === 0 ? <p>No orders yet. Your placed orders will appear here.</p> : orders.map((order) => (
            <article className="portal-order" key={order._id}>
              <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
              <p>{order.items.map((item) => `${item.name}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`).join(", ")}</p>
              <p>Seller: {order.seller?.storeName || "Store"} · {new Date(order.createdAt).toLocaleDateString()}</p>
              <p>PHP {order.total.toFixed(2)} · {order.paymentMethod === "card" ? "Card" : order.paymentMethod === "gcash" ? "GCash" : "Cash on delivery"} · Payment {order.paymentStatus}</p>
              {order.voucherCode && (order.discountAmount ?? 0) > 0 && (
                <p>Voucher {order.voucherCode} saved PHP {(order.discountAmount ?? 0).toFixed(2)} on this order.</p>
              )}
              <p>Delivery address: {order.deliveryAddress.name}, {order.deliveryAddress.addressLine}, {order.deliveryAddress.city}, {order.deliveryAddress.region} {order.deliveryAddress.postalCode} · {order.deliveryAddress.phone}</p>
              <p>Estimated delivery: {order.estimatedDeliveryAt
                ? new Date(order.estimatedDeliveryAt).toLocaleString()
                : order.status === "placed"
                  ? "Waiting for seller approval and an estimate"
                  : "Estimate not available"}</p>
              <p>Delivery rider: {order.deliveryAgent?.name || "Waiting for seller to assign a rider"}{order.deliveryAgent?.phone ? ` · ${order.deliveryAgent.phone}` : ""}</p>
              <DeliveryProgress
                status={order.status}
                statusHistory={order.statusHistory}
                locations={order.tracking?.locationHistory}
                deliveryAddress={order.deliveryAddress}
              />
              {order.status !== "cancelled" && <OrderChat orderId={order._id} user={user} order={order} />}
              <div className="order-report-actions"><ReportAccount subjectId={order.seller?._id} subjectRole="seller" orderId={order._id} />{order.deliveryAgent && <ReportAccount subjectId={order.deliveryAgent._id} subjectRole="delivery" orderId={order._id} />}</div>
              {order.status === "placed" && <button className="portal-secondary" type="button" onClick={() => void cancel(order)}>Cancel order</button>}
            </article>
          ))}
        </section>
      )}
      {activeTab === "messages" && <MessageCenter orders={orders} user={user} />}
    </main>
  );
}
