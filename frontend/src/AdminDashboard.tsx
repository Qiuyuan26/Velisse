import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api";
import type { Account } from "./marketplaceTypes";
import { PrivateMessageCenter } from "./PrivateMessageCenter";
import { VerificationDocumentViewer } from "./VerificationDocumentViewer";

type Verification = {
  id: string; name: string; email: string; role: "seller" | "delivery"; storeName?: string; phone?: string;
  status: string; documentName: string; documentType: string; hasDocument: boolean; submittedAt: string; reviewNote: string;
};
type Report = {
  id: string; reason: string; details: string; status: string; adminNote: string; createdAt: string;
  hasEvidence: boolean; evidenceName: string;
  sellerContactedAt: string | null; sellerContactedBy: string; sellerResponseDeadline: string | null;
  confirmedProduct: { id: string; name: string } | null; fakeProductConfirmedAt: string | null;
  fakeProductConfirmedBy: string; fakeProductNote: string;
  sellerDeactivatedAt: string | null; sellerDeactivatedBy: string;
  reporter: { id: string; name: string; email: string } | null;
  subject: { id: string; name: string; email: string; role: string; storeName?: string; phone?: string } | null;
  order: { id: string; status: string; items: Array<{ productId: string; name: string; variantName: string; quantity: number }> } | null;
};
type AffectedOrder = {
  id: string;
  customer: { id: string; name: string; email: string } | null;
  status: string; paymentMethod: string; paymentStatus: string;
  totalCents: number; refundedCents: number; remainingRefundCents: number; canRefund: boolean; createdAt: string;
  refunds: Array<{ amountCents: number; recordedAt: string; externalReference: string; recordedBy: string }>;
  items: Array<{ name: string; variantName: string; quantity: number; unitPrice: number }>;
};
type AdminUser = { id: string; name: string; email: string; createdAt: string; canRemove: boolean };
type AdminTab = "verifications" | "reports" | "messages" | "admins";

const reasons: Record<string, string> = {
  fake_account: "Possible fake identity", fake_product: "Suspected fake product", unsafe_behavior: "Unsafe behavior", order_issue: "Order issue", harassment: "Harassment", other: "Other",
};

function dateTimeLocalValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function AdminDashboard({ user, onSignOut }: { user: Account; onSignOut: () => void }) {
  const [tab, setTab] = useState<AdminTab>("verifications");
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [messageRecipient, setMessageRecipient] = useState<{ id: string; name: string; role: string }>();
  const [sellerDeadlineInputs, setSellerDeadlineInputs] = useState<Record<string, string>>({});
  const [productChoices, setProductChoices] = useState<Record<string, string>>({});
  const [fakeProductNotes, setFakeProductNotes] = useState<Record<string, string>>({});
  const [refundOrders, setRefundOrders] = useState<Record<string, AffectedOrder[]>>({});
  const [expandedRefunds, setExpandedRefunds] = useState<Record<string, boolean>>({});
  const [refundAmounts, setRefundAmounts] = useState<Record<string, string>>({});
  const [refundReferences, setRefundReferences] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    const [nextVerifications, nextReports, nextAdmins] = await Promise.all([
      apiRequest<Verification[]>("/admin/verifications"),
      apiRequest<Report[]>("/admin/reports"),
      apiRequest<AdminUser[]>("/admin/admins"),
    ]);
    setVerifications(nextVerifications); setReports(nextReports); setAdmins(nextAdmins);
  }, []);

  useEffect(() => {
    refresh().catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Could not load admin workspace."));
  }, [refresh]);

  async function review(item: Verification, decision: "approved" | "rejected", note = "") {
    setBusy(item.id); setNotice("");
    try {
      await apiRequest(`/admin/verifications/${item.id}`, { method: "PATCH", body: JSON.stringify({ decision, note }) });
      await refresh(); setNotice(`${item.name}'s verification was ${decision}.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not update verification."); }
    finally { setBusy(""); }
  }

  async function updateReport(report: Report, status: "reviewing" | "resolved" | "dismissed", adminNote = "") {
    setBusy(report.id); setNotice("");
    try {
      await apiRequest(`/admin/reports/${report.id}`, { method: "PATCH", body: JSON.stringify({ status, adminNote }) });
      await refresh(); setNotice("Report updated.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not update report."); }
    finally { setBusy(""); }
  }

  async function setSellerDeadline(report: Report) {
    const input = sellerDeadlineInputs[report.id];
    const deadline = input ? new Date(input) : null;
    if (!deadline || Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
      setNotice("Choose a future response deadline after contacting the seller.");
      return;
    }
    setBusy(report.id); setNotice("");
    try {
      await apiRequest(`/admin/reports/${report.id}/seller-deadline`, { method: "PUT", body: JSON.stringify({ deadline: deadline.toISOString() }) });
      await refresh(); setNotice("Seller contact and response deadline recorded.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not set the seller response deadline."); }
    finally { setBusy(""); }
  }

  async function confirmFakeProduct(report: Report) {
    const productId = productChoices[report.id] || report.order?.items[0]?.productId;
    if (!productId) { setNotice("Choose a product from the reported order."); return; }
    if (!window.confirm("Confirm that the selected product was verified as fake? This unlocks seller deactivation and order refunds.")) return;
    setBusy(report.id); setNotice("");
    try {
      await apiRequest(`/admin/reports/${report.id}/confirm-fake`, { method: "POST", body: JSON.stringify({ productId, note: fakeProductNotes[report.id] || "" }) });
      await refresh(); setNotice("Fake-product finding recorded.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not confirm this product finding."); }
    finally { setBusy(""); }
  }

  async function deactivateSeller(report: Report) {
    if (!window.confirm(`Deactivate ${report.subject?.name || "this seller"}? They will lose access and all their listings will be hidden. Orders and records will be preserved.`)) return;
    setBusy(report.id); setNotice("");
    try {
      await apiRequest(`/admin/reports/${report.id}/deactivate-seller`, { method: "POST" });
      await refresh(); setNotice("Seller account deactivated; listings are hidden and records are preserved.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not deactivate this seller."); }
    finally { setBusy(""); }
  }

  async function loadAffectedOrders(report: Report) {
    setBusy(`orders-${report.id}`); setNotice("");
    try {
      const orders = await apiRequest<AffectedOrder[]>(`/admin/reports/${report.id}/affected-orders`);
      setRefundOrders((current) => ({ ...current, [report.id]: orders }));
      setExpandedRefunds((current) => ({ ...current, [report.id]: true }));
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load affected orders."); }
    finally { setBusy(""); }
  }

  async function recordManualRefund(report: Report, order: AffectedOrder) {
    const amountInput = refundAmounts[order.id] || "";
    if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(amountInput)) {
      setNotice("Enter a valid refund amount with no more than two decimal places.");
      return;
    }
    const amount = Number(amountInput);
    const amountCents = Math.round(amount * 100);
    if (!Number.isFinite(amount) || amountCents < 1 || amountCents > order.remainingRefundCents) {
      setNotice("Enter a refund amount up to the remaining amount paid for this order.");
      return;
    }
    if (!window.confirm(`Confirm that you have already paid PHP ${(amountCents / 100).toFixed(2)} to ${order.customer?.name || "the buyer"} outside Velisse?`)) return;
    setBusy(order.id); setNotice("");
    try {
      await apiRequest(`/admin/reports/${report.id}/orders/${order.id}/refunds`, {
        method: "POST",
        body: JSON.stringify({
          amountCents,
          externalReference: refundReferences[order.id] || "",
          confirmPaidExternally: true,
        }),
      });
      setRefundAmounts((current) => ({ ...current, [order.id]: "" }));
      await loadAffectedOrders(report);
      await refresh();
      setNotice("Manual refund recorded in the order history.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not record this refund."); }
    finally { setBusy(""); }
  }

  async function addAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy("create-admin"); setNotice("");
    try {
      const formData = new FormData(form);
      await apiRequest("/admin/admins", { method: "POST", body: JSON.stringify(Object.fromEntries(formData.entries())) });
      form.reset(); await refresh(); setNotice("Admin account created.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not create admin account."); }
    finally { setBusy(""); }
  }

  async function removeAdmin(admin: AdminUser) {
    if (!window.confirm(`Remove admin access for ${admin.name}? They will no longer be able to sign in.`)) return;
    setBusy(admin.id); setNotice("");
    try {
      await apiRequest(`/admin/admins/${admin.id}`, { method: "DELETE" });
      await refresh(); setNotice(`${admin.name}'s admin access was removed.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not remove this admin."); }
    finally { setBusy(""); }
  }

  return (
    <main className="admin-workspace">
      <header className="admin-header"><div><p className="eyebrow">Vellise control room</p><h1>Admin workspace</h1><p>Signed in as {user.name} · private account review</p></div><button className="portal-secondary" type="button" onClick={onSignOut}>Sign out</button></header>
      <nav className="admin-tabs" aria-label="Admin sections">
        <button className={tab === "verifications" ? "active" : ""} onClick={() => setTab("verifications")} type="button">Identity review <span>{verifications.length}</span></button>
        <button className={tab === "reports" ? "active" : ""} onClick={() => setTab("reports")} type="button">Reports <span>{reports.filter((item) => ["open", "reviewing", "awaiting_seller", "fake_confirmed"].includes(item.status)).length}</span></button>
        <button className={tab === "messages" ? "active" : ""} onClick={() => setTab("messages")} type="button">Messages</button>
        <button className={tab === "admins" ? "active" : ""} onClick={() => setTab("admins")} type="button">Admin accounts <span>{admins.length}</span></button>
      </nav>
      {notice && <p className="portal-notice" role="status">{notice}</p>}

      {tab === "verifications" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Seller and rider verification</h2><p>Check the submitted document before granting access.</p></div><span>{verifications.length} waiting</span></div>
        {verifications.length === 0 ? <div className="admin-empty">No identity documents need review.</div> : verifications.map((item) => <article className="admin-card" key={item.id}>
          <div className="admin-card-heading"><div><span className="admin-role-tag">{item.role === "seller" ? "Seller" : "Delivery rider"}</span><h3>{item.name}</h3><p>{item.email}{item.storeName ? ` · ${item.storeName}` : ""}{item.phone ? ` · ${item.phone}` : ""}</p></div><span className={`status-pill status-${item.status}`}>{item.status}</span></div>
          <p className="admin-document-meta">Submitted {new Date(item.submittedAt).toLocaleString()} · {item.documentName || "No document name"}</p>
          {item.reviewNote && <p className="admin-review-note">Previous note: {item.reviewNote}</p>}
          <div className="admin-card-actions">{item.hasDocument && <VerificationDocumentViewer endpoint={`/admin/verifications/${item.id}/document`} documentName={item.documentName || "Verification document"} buttonLabel="View document" />}<button className="button button-dark" type="button" disabled={busy === item.id || !item.hasDocument} onClick={() => void review(item, "approved")}>Approve</button><button className="portal-secondary admin-reject" type="button" disabled={busy === item.id} onClick={() => { const note = window.prompt("Optional reason for rejection:") || "Please upload a clearer or correct document."; void review(item, "rejected", note); }}>Reject</button></div>
        </article>)}
      </section>}

      {tab === "reports" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Buyer reports</h2><p>Reports about sellers and assigned delivery riders.</p></div><span>{reports.length} total</span></div>
        {reports.length === 0 ? <div className="admin-empty">No reports have been submitted.</div> : reports.map((report) => <article className="admin-card" key={report.id}>
          <div className="admin-card-heading"><div><span className="admin-role-tag">{report.subject?.role || "Account"} · {reasons[report.reason] || report.reason}</span><h3>{report.subject?.name || "Account unavailable"}</h3><p>Reported by {report.reporter?.name || "Buyer"} · {report.reporter?.email || ""}{report.order ? ` · Order ${report.order.id.slice(-8).toUpperCase()}` : ""}</p></div><span className={`status-pill status-${report.status}`}>{report.status}</span></div>
          <p className="admin-report-details">{report.details}</p><small className="admin-document-meta">{new Date(report.createdAt).toLocaleString()} · {report.subject?.email}{report.subject?.phone ? ` · ${report.subject.phone}` : ""}</small>
          {report.subject?.role === "seller" && (report.fakeProductConfirmedAt || !["resolved", "dismissed"].includes(report.status)) && <section className="admin-investigation">
            {!report.fakeProductConfirmedAt ? <>
              <p>Message the seller first, then record the response deadline. A fake-product finding can only be confirmed after that deadline passes.</p>
              <label>Seller response deadline<input type="datetime-local" min={dateTimeLocalValue(new Date().toISOString())} value={sellerDeadlineInputs[report.id] ?? (report.sellerResponseDeadline && new Date(report.sellerResponseDeadline) > new Date() ? dateTimeLocalValue(report.sellerResponseDeadline) : "")} onChange={(event) => setSellerDeadlineInputs((current) => ({ ...current, [report.id]: event.target.value }))} /></label>
              <button className="portal-secondary" type="button" disabled={busy === report.id || !sellerDeadlineInputs[report.id]} onClick={() => void setSellerDeadline(report)}>{report.sellerContactedAt ? "Update response deadline" : "I contacted the seller — set deadline"}</button>
              {report.sellerResponseDeadline && <small className="admin-document-meta">Contact recorded {report.sellerContactedAt ? new Date(report.sellerContactedAt).toLocaleString() : ""}{report.sellerContactedBy ? ` by ${report.sellerContactedBy}` : ""} · response due {new Date(report.sellerResponseDeadline).toLocaleString()}</small>}
              {report.status === "awaiting_seller" && report.order && <><label>Product confirmed as fake<select value={productChoices[report.id] ?? report.order.items[0]?.productId ?? ""} onChange={(event) => setProductChoices((current) => ({ ...current, [report.id]: event.target.value }))}><option value="" disabled>Choose an order item</option>{report.order.items.map((item) => <option value={item.productId} key={item.productId}>{item.name}{item.variantName ? ` · ${item.variantName}` : ""} × {item.quantity}</option>)}</select></label><label>Finding notes (optional)<textarea value={fakeProductNotes[report.id] || ""} maxLength={1000} onChange={(event) => setFakeProductNotes((current) => ({ ...current, [report.id]: event.target.value }))} placeholder="Why is this product confirmed fake?" /></label><button className="button button-dark" type="button" disabled={busy === report.id || !report.sellerResponseDeadline || new Date(report.sellerResponseDeadline) > new Date() || !report.order.items.length} onClick={() => void confirmFakeProduct(report)}>Confirm fake product</button></>}
            </> : <>
              <p><strong>Fake-product finding confirmed:</strong> {report.confirmedProduct?.name || "Reported order item"} · {report.fakeProductConfirmedBy || "Admin"} · {new Date(report.fakeProductConfirmedAt).toLocaleString()}</p>
              {report.fakeProductNote && <p>{report.fakeProductNote}</p>}
              {report.sellerDeactivatedAt
                ? <p>Seller deactivated {new Date(report.sellerDeactivatedAt).toLocaleString()} by {report.sellerDeactivatedBy || "admin"}; listings are hidden and records are retained.</p>
                : <button className="portal-secondary admin-reject" type="button" disabled={busy === report.id} onClick={() => void deactivateSeller(report)}>Deactivate seller and hide listings</button>}
              <div className="admin-refunds">
                <button className="portal-secondary" type="button" disabled={busy === `orders-${report.id}`} onClick={() => void loadAffectedOrders(report)}>{busy === `orders-${report.id}` ? "Loading orders..." : expandedRefunds[report.id] ? "Refresh affected orders" : "Review affected orders and refunds"}</button>
                {expandedRefunds[report.id] && (refundOrders[report.id] || []).map((order) => <article className="admin-refund-order" key={order.id}>
                  <strong>Order {order.id.slice(-8).toUpperCase()} · {order.customer?.name || "Buyer"}</strong>
                  <p>{order.items.map((item) => `${item.name}${item.variantName ? ` · ${item.variantName}` : ""} × ${item.quantity}`).join(", ")} · {order.paymentMethod.replaceAll("_", " ")} · {order.paymentStatus}</p>
                  <p>Paid PHP {(order.totalCents / 100).toFixed(2)} · refunded PHP {(order.refundedCents / 100).toFixed(2)} · remaining PHP {(order.remainingRefundCents / 100).toFixed(2)}</p>
                  {order.refunds.length > 0 && <ul className="admin-refund-history">{order.refunds.map((refund, index) => <li key={`${order.id}-${index}`}>PHP {(refund.amountCents / 100).toFixed(2)} recorded {new Date(refund.recordedAt).toLocaleString()} by {refund.recordedBy}{refund.externalReference ? ` · Ref ${refund.externalReference}` : ""}</li>)}</ul>}
                  {order.canRefund ? <form className="admin-refund-form" onSubmit={(event) => { event.preventDefault(); void recordManualRefund(report, order); }}>
                    <label>Refund amount (PHP)<input type="number" min="0.01" step="0.01" max={(order.remainingRefundCents / 100).toFixed(2)} value={refundAmounts[order.id] || ""} onChange={(event) => setRefundAmounts((current) => ({ ...current, [order.id]: event.target.value }))} required /></label>
                    <label>External payment reference (optional)<input maxLength={120} value={refundReferences[order.id] || ""} onChange={(event) => setRefundReferences((current) => ({ ...current, [order.id]: event.target.value }))} /></label>
                    <button className="portal-secondary" type="submit" disabled={busy === order.id || !refundAmounts[order.id]}>{busy === order.id ? "Recording..." : "Record completed manual refund"}</button>
                  </form> : <small>{order.paymentStatus !== "paid" ? "Not eligible: payment has not been confirmed." : "This order has no remaining refundable balance."}</small>}
                </article>)}
              </div>
            </>}
          </section>}
          <label className="admin-note-field">Admin note<textarea key={`${report.id}-${report.adminNote}`} defaultValue={report.adminNote} maxLength={1000} placeholder="Internal follow-up note" /></label>
          <div className="admin-card-actions">
            {report.hasEvidence && <VerificationDocumentViewer endpoint={`/admin/reports/${report.id}/evidence`} documentName={report.evidenceName || "Report photo"} buttonLabel="View photo evidence" />}
            {report.subject && <button className="portal-secondary" type="button" onClick={() => { setMessageRecipient({ id: report.subject!.id, name: report.subject!.name, role: report.subject!.role }); setTab("messages"); }}>Send them a message</button>}
            {report.reporter && <button className="portal-secondary" type="button" onClick={() => { setMessageRecipient({ id: report.reporter!.id, name: report.reporter!.name, role: "buyer" }); setTab("messages"); }}>Message reporting buyer</button>}
            {!["awaiting_seller", "fake_confirmed"].includes(report.status) && <button className="portal-secondary" type="button" disabled={busy === report.id} onClick={(event) => { const note = event.currentTarget.closest(".admin-card")?.querySelector("textarea")?.value || ""; void updateReport(report, "reviewing", note); }}>Mark reviewing</button>}
            <button className="button button-dark" type="button" disabled={busy === report.id} onClick={(event) => { const note = event.currentTarget.closest(".admin-card")?.querySelector("textarea")?.value || ""; void updateReport(report, "resolved", note); }}>Resolve</button>
            {!["awaiting_seller", "fake_confirmed"].includes(report.status) && <button className="portal-secondary" type="button" disabled={busy === report.id} onClick={(event) => { const note = event.currentTarget.closest(".admin-card")?.querySelector("textarea")?.value || ""; void updateReport(report, "dismissed", note); }}>Dismiss</button>}
          </div>
        </article>)}
      </section>}

      {tab === "messages" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Private conversations</h2><p>Only you and the selected account can see these messages.</p></div></div>
        <PrivateMessageCenter key={messageRecipient?.id ?? "private-inbox"} user={user} initialParticipant={messageRecipient} />
      </section>}

      {tab === "admins" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Admin accounts</h2><p>Only an existing admin can add another admin.</p></div></div>
        <div className="admin-two-column"><form className="portal-panel portal-form admin-create-form" onSubmit={(event) => void addAdmin(event)}><h3>Add an admin</h3><label>Name<input name="name" minLength={2} maxLength={80} required /></label><label>Email<input name="email" type="email" maxLength={254} required /></label><label>Password<input name="password" type="password" minLength={10} maxLength={72} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{10,72}" required /></label><small>Use a unique password and share it only with the intended admin.</small><button className="button button-dark" type="submit" disabled={busy === "create-admin"}>{busy === "create-admin" ? "Creating..." : "Create admin account"}</button></form>
          <section className="portal-panel admin-account-list"><h3>Active admins</h3>{admins.map((admin) => <article key={admin.id}><strong>{admin.name}</strong><span>{admin.email}</span><small>Added {new Date(admin.createdAt).toLocaleDateString()}</small>{admin.canRemove && <button className="portal-secondary admin-remove-button" type="button" disabled={busy === admin.id} onClick={() => void removeAdmin(admin)}>{busy === admin.id ? "Removing..." : "Remove access"}</button>}</article>)}</section></div>
      </section>}
    </main>
  );
}
