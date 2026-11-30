import { useEffect, useState } from "react";
import { apiUrl } from "./api";

type Preview = { url: string; name: string; contentType: string };

export function VerificationDocumentViewer({
  endpoint,
  documentName,
  buttonLabel,
}: {
  endpoint: string;
  documentName: string;
  buttonLabel: string;
}) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  async function openDocument() {
    setBusy(true);
    setNotice("");
    try {
      const token = window.localStorage.getItem("vellise-token");
      const response = await fetch(apiUrl(endpoint), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        throw new Error(result.message || "Could not open this private document.");
      }
      const blob = await response.blob();
      setPreview({
        url: URL.createObjectURL(blob),
        name: documentName,
        contentType: response.headers.get("content-type")?.split(";")[0] || blob.type,
      });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not open this private document.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="verification-document-viewer">
      <button className="portal-secondary" type="button" disabled={busy} onClick={() => void openDocument()}>
        {busy ? "Opening..." : buttonLabel}
      </button>
      {notice && <small className="document-viewer-notice" role="status">{notice}</small>}
      {preview && <div className="document-preview-overlay" role="presentation" onMouseDown={(event) => {
        if (event.target === event.currentTarget) setPreview(null);
      }}>
        <section className="document-preview-panel" role="dialog" aria-modal="true" aria-labelledby="document-preview-title">
          <header><h2 id="document-preview-title">{preview.name}</h2><button className="portal-secondary" type="button" onClick={() => setPreview(null)}>Close</button></header>
          <div className="document-preview-content">
            {preview.contentType === "application/pdf"
              ? <iframe title={preview.name} src={preview.url} />
              : <img src={preview.url} alt={preview.name} />}
          </div>
        </section>
      </div>}
    </div>
  );
}
