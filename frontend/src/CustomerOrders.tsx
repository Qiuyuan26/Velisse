import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import { DeliveryProgress } from "./DeliveryProgress";
import { MessageCenter, OrderChat } from "./OrderChat";
import { PrivateMessageCenter } from "./PrivateMessageCenter";
import { ReportAccount } from "./ReportAccount";
import { BuyerMessageBell } from "./BuyerMessageBell";
import type { Account, CustomerProfile, MarketplaceOrder, ShippingAddress } from "./marketplaceTypes";

type CustomerTab = "profile" | "orders" | "messages";

function emptyShippingAddress(name: string): ShippingAddress {
  return { name, phone: "", addressLine: "", city: "", region: "", postalCode: "" };
}

export function CustomerOrders({
  user,
  onExit,
  initialTab = "orders",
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
  const [cancelingOrderId, setCancelingOrderId] = useState("");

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
    if (!window.confirm("Cancel this cash-on-delivery order? Orders cannot be cancelled after rider pickup.")) return;
    setNotice("");
    setCancelingOrderId(order._id);
    try {
      await apiRequest(`/orders/${order._id}/cancel`, { method: "PATCH" });
      setOrders((current) => current.map((item) => item._id === order._id ? { ...item, status: "cancelled" } : item));
      setNotice("Order cancelled.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not cancel this order.");
    } finally {
      setCancelingOrderId("");
    }
  }

  function canCancel(order: MarketplaceOrder) {
    return order.paymentMethod === "cash_on_delivery"
      && order.paymentStatus !== "paid"
      && ["placed", "confirmed", "ready_for_pickup"].includes(order.status);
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
        <div><p className="eyebrow">Your account</p><h1>{activeTab === "profile" ? "My Profile" : activeTab === "messages" ? "Messages" : "My Orders"}</h1></div>
        <div className="customer-header-actions">
          <BuyerMessageBell user={user} onClick={() => setActiveTab("messages")} />
          <button className="portal-secondary" type="button" onClick={onExit}>Back to storefront</button>
        </div>
      </header>
      {notice && <p className="portal-notice" role="status">{notice}</p>}
      <nav className="portal-tab-nav" aria-label="Your account sections">
        <button type="button" className={activeTab === "profile" ? "active" : ""} aria-pressed={activeTab === "profile"} onClick={() => setActiveTab("profile")}>Profile</button>
        <button type="button" className={activeTab === "orders" ? "active" : ""} aria-pressed={activeTab === "orders"} onClick={() => setActiveTab("orders")}>My Orders</button>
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
              <label>Recipient name<input value={shippingAddress.name} onChange={(event) => updateAddress("name", event.target.value)} minLength={2} maxLength={80} pattern="[^0-9]*" title="Recipient name must not contain numbers" required /></label>
              <label>Phone number<input type="tel" inputMode="numeric" value={shippingAddress.phone} onChange={(event) => updateAddress("phone", event.target.value)} minLength={11} maxLength={11} pattern="09[0-9]{9}" title="Enter an 11-digit mobile number starting with 09" required /></label>
              <label>Street address<input value={shippingAddress.addressLine} onChange={(event) => updateAddress("addressLine", event.target.value)} minLength={5} maxLength={200} pattern=".*[^0-9].*" title="Street address cannot contain only numbers" required /></label>
              <div className="portal-form-row">
                <label>City<input value={shippingAddress.city} onChange={(event) => updateAddress("city", event.target.value)} minLength={2} maxLength={80} pattern=".*[^0-9].*" title="City cannot contain only numbers" required /></label>
                <label>Region<input value={shippingAddress.region} onChange={(event) => updateAddress("region", event.target.value)} minLength={2} maxLength={80} required /></label>
              </div>
              <label>Postal code<input inputMode="numeric" value={shippingAddress.postalCode} onChange={(event) => updateAddress("postalCode", event.target.value)} minLength={4} maxLength={4} pattern="[0-9]{4}" title="Enter a 4-digit postal code" required /></label>
              <button className="button button-dark" type="submit" disabled={profileSaving}>{profileSaving ? "Saving..." : "Save shipping address"}</button>
            </form>
          </section>
        </div>
      )}
      {activeTab === "orders" && (
        <section className="portal-panel portal-orders">
          {orders.length === 0 ? <p>No orders yet. Your purchases will appear here.</p> : orders.map((order) => (
            <article className="portal-order" key={order._id}>
              <div className="portal-order-heading"><strong>Order {order._id.slice(-8).toUpperCase()}</strong><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
              <div className="buyer-order-actions">
                <div>
                  <strong>Need help with this order?</strong>
                  <div className="order-report-actions"><ReportAccount subjectId={order.seller?._id} subjectRole="seller" orderId={order._id} />{order.deliveryAgent && <ReportAccount subjectId={order.deliveryAgent._id} subjectRole="delivery" orderId={order._id} />}</div>
                </div>
                {canCancel(order) && <button className="portal-secondary" type="button" disabled={cancelingOrderId === order._id} onClick={() => void cancel(order)}>{cancelingOrderId === order._id ? "Cancelling..." : "Cancel order"}</button>}
                {order.paymentMethod === "gcash" && <small>GCash orders cannot be cancelled.</small>}
                {["picked_up", "in_transit", "delivered"].includes(order.status) && <small>This order can no longer be cancelled because it has shipped.</small>}
              </div>
              <p>{order.items.map((item) => `${item.name}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`).join(", ")}</p>
              <p>Seller: {order.seller?.storeName || "Store"} · {new Date(order.createdAt).toLocaleDateString()}</p>
              <p>PHP {order.total.toFixed(2)} · {order.paymentMethod === "card" ? "Card" : order.paymentMethod === "gcash" ? "GCash" : "Cash on delivery"} · Payment {order.paymentStatus}</p>
              {(order.refundedCents ?? 0) > 0 && <p>Refund recorded: PHP {((order.refundedCents ?? 0) / 100).toFixed(2)}</p>}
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
            </article>
          ))}
        </section>
      )}
      {activeTab === "messages" && <><PrivateMessageCenter user={user} /><MessageCenter orders={orders} user={user} /></>}
    </main>
  );
}
