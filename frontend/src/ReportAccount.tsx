import { useState } from "react";
import { apiRequest } from "./api";

export function ReportAccount({ subjectId, subjectRole, orderId }: { subjectId?: string; subjectRole: "seller" | "delivery"; orderId: string }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  if (!subjectId) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subjectId) return;
    const form = event.currentTarget; setBusy(true); setNotice("");
    try {
      const formData = new FormData(form);
      formData.set("subjectId", subjectId);
      formData.set("orderId", orderId);
      const evidence = formData.get("evidenceImage");
      if (evidence instanceof File && evidence.size > 5 * 1024 * 1024) throw new Error("Report photos must be 5 MB or smaller.");
      if (evidence instanceof File && evidence.size > 0 && !["image/jpeg", "image/png", "image/webp"].includes(evidence.type)) {
        throw new Error("Choose a JPEG, PNG, or WebP photo.");
      }
      if (evidence instanceof File && evidence.size === 0) formData.delete("evidenceImage");
      await apiRequest("/reports", { method: "POST", body: formData });
      form.reset(); setOpen(false); setNotice("Your report was sent to the admin team.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not send your report."); }
    finally { setBusy(false); }
  }

  return <div className="account-report"><button className="report-link" type="button" onClick={() => { setOpen((value) => !value); setNotice(""); }}>Report {subjectRole === "seller" ? "seller" : "delivery rider"}</button>
    {notice && <small role="status">{notice}</small>}
    {open && <form className="report-form" onSubmit={(event) => void submit(event)}><label>Reason<select name="reason" defaultValue="fake_product" required><option value="fake_product">Suspected fake product</option><option value="fake_account">Possible fake account</option><option value="unsafe_behavior">Unsafe behavior</option><option value="order_issue">Order issue</option><option value="harassment">Harassment</option><option value="other">Other</option></select></label><label>What happened?<textarea name="details" minLength={10} maxLength={1500} required placeholder="Describe the concern so an admin can review it." /></label><label>Photo evidence (optional)<input name="evidenceImage" type="file" accept="image/jpeg,image/png,image/webp" /></label><small>JPEG, PNG, or WebP; up to 5 MB. Your photo is visible to admins only.</small><div><button className="portal-secondary" type="button" onClick={() => setOpen(false)}>Cancel</button><button className="portal-secondary" type="submit" disabled={busy}>{busy ? "Sending..." : "Send report"}</button></div></form>}
  </div>;
}
