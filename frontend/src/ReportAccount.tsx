import { useState } from "react";
import { apiRequest } from "./api";

export function ReportAccount({ subjectId, subjectRole, orderId }: { subjectId?: string; subjectRole: "seller" | "delivery"; orderId: string }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  if (!subjectId) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true); setNotice("");
    try {
      const values = Object.fromEntries(new FormData(form).entries());
      await apiRequest("/reports", { method: "POST", body: JSON.stringify({ ...values, subjectId, orderId }) });
      form.reset(); setOpen(false); setNotice("Your report was sent to the admin team.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not send your report."); }
    finally { setBusy(false); }
  }

  return <div className="account-report"><button className="report-link" type="button" onClick={() => { setOpen((value) => !value); setNotice(""); }}>Report {subjectRole === "seller" ? "seller" : "delivery rider"}</button>
    {notice && <small role="status">{notice}</small>}
    {open && <form className="report-form" onSubmit={(event) => void submit(event)}><label>Reason<select name="reason" defaultValue="fake_account" required><option value="fake_account">Possible fake account</option><option value="unsafe_behavior">Unsafe behavior</option><option value="order_issue">Order issue</option><option value="harassment">Harassment</option><option value="other">Other</option></select></label><label>What happened?<textarea name="details" minLength={10} maxLength={1500} required placeholder="Describe the concern so an admin can review it." /></label><div><button className="portal-secondary" type="button" onClick={() => setOpen(false)}>Cancel</button><button className="portal-secondary" type="submit" disabled={busy}>{busy ? "Sending..." : "Send report"}</button></div></form>}
  </div>;
}
