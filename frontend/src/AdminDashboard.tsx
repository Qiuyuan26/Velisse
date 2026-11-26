import { useCallback, useEffect, useState } from "react";
import { apiRequest, apiUrl } from "./api";
import type { Account, MarketplaceOrder } from "./marketplaceTypes";
import { MessageCenter } from "./OrderChat";

type Verification = {
  id: string; name: string; email: string; role: "seller" | "delivery"; storeName?: string; phone?: string;
  status: string; documentName: string; documentType: string; hasDocument: boolean; submittedAt: string; reviewNote: string;
};
type Report = {
  id: string; reason: string; details: string; status: string; adminNote: string; createdAt: string;
  reporter: { name: string; email: string } | null;
  subject: { id: string; name: string; email: string; role: string; storeName?: string; phone?: string } | null;
  order: { id: string; status: string } | null;
};
type AdminUser = { id: string; name: string; email: string; createdAt: string };
type AdminTab = "verifications" | "reports" | "messages" | "admins";

const reasons: Record<string, string> = {
  fake_account: "Possible fake identity", unsafe_behavior: "Unsafe behavior", order_issue: "Order issue", harassment: "Harassment", other: "Other",
};

export function AdminDashboard({ user, onSignOut }: { user: Account; onSignOut: () => void }) {
  const [tab, setTab] = useState<AdminTab>("verifications");
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [messageOrders, setMessageOrders] = useState<MarketplaceOrder[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    const [nextVerifications, nextReports, nextAdmins, nextMessageOrders] = await Promise.all([
      apiRequest<Verification[]>("/admin/verifications"),
      apiRequest<Report[]>("/admin/reports"),
      apiRequest<AdminUser[]>("/admin/admins"),
      apiRequest<MarketplaceOrder[]>("/admin/message-orders"),
    ]);
    setVerifications(nextVerifications); setReports(nextReports); setAdmins(nextAdmins);
    setMessageOrders(nextMessageOrders);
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

  async function openDocument(item: Verification) {
    setBusy(item.id); setNotice("");
    try {
      const token = window.localStorage.getItem("vellise-token");
      const response = await fetch(apiUrl(`/admin/verifications/${item.id}/document`), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!response.ok) throw new Error("Could not open this private document.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.target = "_blank"; link.rel = "noopener";
      link.download = item.documentName || "verification-document";
      document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not open this document."); }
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

  async function addAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy("create-admin"); setNotice("");
    try {
      const formData = new FormData(form);
      await apiRequest("/admin/admins", { method: "POST", body: JSON.stringify(Object.fromEntries(formData.entries())) });
      form.reset(); await refresh(); setNotice("Admin account created.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not create admin account."); }
    finally { setBusy(""); }
  }

  return (
    <main className="admin-workspace">
      <header className="admin-header"><div><p className="eyebrow">Vellise control room</p><h1>Admin workspace</h1><p>Signed in as {user.name} · private account review</p></div><button className="portal-secondary" type="button" onClick={onSignOut}>Sign out</button></header>
      <nav className="admin-tabs" aria-label="Admin sections">
        <button className={tab === "verifications" ? "active" : ""} onClick={() => setTab("verifications")} type="button">Identity review <span>{verifications.length}</span></button>
        <button className={tab === "reports" ? "active" : ""} onClick={() => setTab("reports")} type="button">Reports <span>{reports.filter((item) => ["open", "reviewing"].includes(item.status)).length}</span></button>
        <button className={tab === "messages" ? "active" : ""} onClick={() => setTab("messages")} type="button">Messages <span>{messageOrders.length}</span></button>
        <button className={tab === "admins" ? "active" : ""} onClick={() => setTab("admins")} type="button">Admin accounts <span>{admins.length}</span></button>
      </nav>
      {notice && <p className="portal-notice" role="status">{notice}</p>}

      {tab === "verifications" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Seller and rider verification</h2><p>Check the submitted document before granting access.</p></div><span>{verifications.length} waiting</span></div>
        {verifications.length === 0 ? <div className="admin-empty">No identity documents need review.</div> : verifications.map((item) => <article className="admin-card" key={item.id}>
          <div className="admin-card-heading"><div><span className="admin-role-tag">{item.role === "seller" ? "Seller" : "Delivery rider"}</span><h3>{item.name}</h3><p>{item.email}{item.storeName ? ` · ${item.storeName}` : ""}{item.phone ? ` · ${item.phone}` : ""}</p></div><span className={`status-pill status-${item.status}`}>{item.status}</span></div>
          <p className="admin-document-meta">Submitted {new Date(item.submittedAt).toLocaleString()} · {item.documentName || "No document name"}</p>
          {item.reviewNote && <p className="admin-review-note">Previous note: {item.reviewNote}</p>}
          <div className="admin-card-actions">{item.hasDocument && <button className="portal-secondary" type="button" disabled={busy === item.id} onClick={() => void openDocument(item)}>View document</button>}<button className="button button-dark" type="button" disabled={busy === item.id || !item.hasDocument} onClick={() => void review(item, "approved")}>Approve</button><button className="portal-secondary admin-reject" type="button" disabled={busy === item.id} onClick={() => { const note = window.prompt("Optional reason for rejection:") || "Please upload a clearer or correct document."; void review(item, "rejected", note); }}>Reject</button></div>
        </article>)}
      </section>}

      {tab === "reports" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Buyer reports</h2><p>Reports about sellers and assigned delivery riders.</p></div><span>{reports.length} total</span></div>
        {reports.length === 0 ? <div className="admin-empty">No reports have been submitted.</div> : reports.map((report) => <article className="admin-card" key={report.id}>
          <div className="admin-card-heading"><div><span className="admin-role-tag">{report.subject?.role || "Account"} · {reasons[report.reason] || report.reason}</span><h3>{report.subject?.name || "Account unavailable"}</h3><p>Reported by {report.reporter?.name || "Buyer"} · {report.reporter?.email || ""}{report.order ? ` · Order ${report.order.id.slice(-8).toUpperCase()}` : ""}</p></div><span className={`status-pill status-${report.status}`}>{report.status}</span></div>
          <p className="admin-report-details">{report.details}</p><small className="admin-document-meta">{new Date(report.createdAt).toLocaleString()} · {report.subject?.email}{report.subject?.phone ? ` · ${report.subject.phone}` : ""}</small>
          <label className="admin-note-field">Admin note<textarea key={`${report.id}-${report.adminNote}`} defaultValue={report.adminNote} maxLength={1000} placeholder="Internal follow-up note" /></label>
          <div className="admin-card-actions"><button className="portal-secondary" type="button" disabled={busy === report.id} onClick={(event) => { const note = event.currentTarget.closest(".admin-card")?.querySelector("textarea")?.value || ""; void updateReport(report, "reviewing", note); }}>Mark reviewing</button><button className="button button-dark" type="button" disabled={busy === report.id} onClick={(event) => { const note = event.currentTarget.closest(".admin-card")?.querySelector("textarea")?.value || ""; void updateReport(report, "resolved", note); }}>Resolve</button><button className="portal-secondary" type="button" disabled={busy === report.id} onClick={(event) => { const note = event.currentTarget.closest(".admin-card")?.querySelector("textarea")?.value || ""; void updateReport(report, "dismissed", note); }}>Dismiss</button></div>
        </article>)}
      </section>}

      {tab === "messages" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Buyer and seller conversations</h2><p>Open an order thread to contact both people. Admin messages are visible to the buyer and seller.</p></div><span>{messageOrders.length} orders</span></div>
        <MessageCenter orders={messageOrders} user={user} />
      </section>}

      {tab === "admins" && <section className="admin-list"><div className="admin-section-heading"><div><h2>Admin accounts</h2><p>Only an existing admin can add another admin.</p></div></div>
        <div className="admin-two-column"><form className="portal-panel portal-form admin-create-form" onSubmit={(event) => void addAdmin(event)}><h3>Add an admin</h3><label>Name<input name="name" minLength={2} maxLength={80} required /></label><label>Email<input name="email" type="email" maxLength={254} required /></label><label>Password<input name="password" type="password" minLength={10} maxLength={72} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{10,72}" required /></label><small>Use a unique password and share it only with the intended admin.</small><button className="button button-dark" type="submit" disabled={busy === "create-admin"}>{busy === "create-admin" ? "Creating..." : "Create admin account"}</button></form>
          <section className="portal-panel admin-account-list"><h3>Active admins</h3>{admins.map((admin) => <article key={admin.id}><strong>{admin.name}</strong><span>{admin.email}</span><small>Added {new Date(admin.createdAt).toLocaleDateString()}</small></article>)}</section></div>
      </section>}
    </main>
  );
}
