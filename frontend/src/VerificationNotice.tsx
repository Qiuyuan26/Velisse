import { useState } from "react";
import { apiRequest } from "./api";
import type { Account } from "./marketplaceTypes";

export function VerificationNotice({ user }: { user: Account }) {
  const [status, setStatus] = useState(user.verificationStatus || "approved");
  const [note, setNote] = useState(user.verificationNote || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (status === "approved" || status === "not_required") {
    return null;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true); setMessage("");
    try {
      const formData = new FormData(form);
      const result = await apiRequest<{ verificationStatus: "pending"; verificationNote: string }>("/auth/verification-document", { method: "POST", body: formData });
      setStatus(result.verificationStatus); setNote(result.verificationNote); setMessage("Document resubmitted for admin review."); form.reset();
      const current = window.localStorage.getItem("vellise-user");
      if (current) {
        try { window.localStorage.setItem("vellise-user", JSON.stringify({ ...JSON.parse(current), verificationStatus: result.verificationStatus, verificationNote: "" })); }
        catch { /* keep the confirmation visible even if a stale profile cannot be refreshed */ }
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not upload the document."); }
    finally { setBusy(false); }
  }

  return <section className={`verification-banner verification-${status}`} role="status"><div><strong>{status === "pending" ? "Identity review in progress" : "Document needs another review"}</strong><p>{status === "pending" ? "An admin will check the private document you submitted. Selling or delivery actions are paused until approval." : note || "Please upload a clear identity or business document for another review."}</p>{message && <small>{message}</small>}</div>{status === "rejected" && <div className="verification-actions"><form onSubmit={(event) => void submit(event)}><label>Upload a new JPG, PNG, or PDF<input type="file" name="verificationDocument" accept="image/jpeg,image/png,application/pdf" required /></label><button className="portal-secondary" type="submit" disabled={busy}>{busy ? "Uploading..." : "Resubmit document"}</button></form></div>}</section>;
}
