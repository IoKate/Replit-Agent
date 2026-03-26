import { useState, useEffect, useCallback, useRef } from "react";
import { Trash2, Link, FileText, Image, Loader2, CheckCircle, AlertCircle, Clock, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type SourceType = "url" | "pdf" | "image";
type Status = "pending" | "processing" | "ready" | "error";

interface KnowledgeDocument {
  id: number;
  title: string;
  sourceType: SourceType;
  sourceUrl: string | null;
  extractedText: string | null;
  status: Status;
  createdAt: string;
}

async function requestUploadUrl(file: File): Promise<{ uploadURL: string; objectPath: string }> {
  const res = await fetch(`${API_BASE}/api/storage/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
  });
  if (!res.ok) throw new Error("Failed to get upload URL");
  return res.json();
}

async function uploadToStorage(file: File, uploadURL: string): Promise<void> {
  const res = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) throw new Error("Failed to upload file");
}

function SourceTypeBadge({ type }: { type: SourceType }) {
  const config: Record<SourceType, { label: string; icon: React.ReactNode; className: string }> = {
    url: { label: "URL", icon: <Link className="w-3 h-3" />, className: "bg-blue-100 text-blue-800 border-blue-200" },
    pdf: { label: "PDF", icon: <FileText className="w-3 h-3" />, className: "bg-orange-100 text-orange-800 border-orange-200" },
    image: { label: "Image", icon: <Image className="w-3 h-3" />, className: "bg-purple-100 text-purple-800 border-purple-200" },
  };
  const { label, icon, className } = config[type];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${className}`}>
      {icon}
      {label}
    </span>
  );
}

function StatusBadge({ status }: { status: Status }) {
  const config: Record<Status, { label: string; icon: React.ReactNode; className: string }> = {
    pending: { label: "Pending", icon: <Clock className="w-3 h-3" />, className: "bg-gray-100 text-gray-600 border-gray-200" },
    processing: { label: "Processing", icon: <Loader2 className="w-3 h-3 animate-spin" />, className: "bg-yellow-100 text-yellow-700 border-yellow-200" },
    ready: { label: "Ready", icon: <CheckCircle className="w-3 h-3" />, className: "bg-green-100 text-green-700 border-green-200" },
    error: { label: "Error", icon: <AlertCircle className="w-3 h-3" />, className: "bg-red-100 text-red-700 border-red-200" },
  };
  const { label, icon, className } = config[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${className}`}>
      {icon}
      {label}
    </span>
  );
}

export default function Admin() {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [urlInput, setUrlInput] = useState("");
  const [urlTitle, setUrlTitle] = useState("");
  const [addingUrl, setAddingUrl] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/knowledge`);
      if (!res.ok) throw new Error("Failed to fetch");
      const docs: KnowledgeDocument[] = await res.json();
      setDocuments(docs);
    } catch {
      // silently fail on poll
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === "pending" || d.status === "processing");
    if (hasProcessing) {
      if (!pollIntervalRef.current) {
        pollIntervalRef.current = setInterval(fetchDocuments, 3000);
      }
    } else {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    }
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [documents, fetchDocuments]);

  const addUrl = async () => {
    if (!urlInput.trim()) return;
    setAddingUrl(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/knowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType: "url",
          sourceUrl: urlInput.trim(),
          title: urlTitle.trim() || urlInput.trim(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error || "Failed to add URL");
      }
      const doc: KnowledgeDocument = await res.json();
      setDocuments((prev) => [...prev, doc]);
      setUrlInput("");
      setUrlTitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add URL");
    } finally {
      setAddingUrl(false);
    }
  };

  const uploadFile = async (file: File) => {
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = file.type.startsWith("image/") || /\.(png|jpg|jpeg)$/i.test(file.name);
    if (!isPdf && !isImage) {
      setError("Only PDF and image files (PNG, JPG) are supported.");
      return;
    }
    setUploadingFile(true);
    setError(null);
    try {
      const { uploadURL, objectPath } = await requestUploadUrl(file);
      await uploadToStorage(file, uploadURL);

      const sourceType: SourceType = isPdf ? "pdf" : "image";
      const res = await fetch(`${API_BASE}/api/knowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType,
          sourceUrl: objectPath,
          title: file.name,
          mimeType: file.type || (isPdf ? "application/pdf" : "image/jpeg"),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error || "Failed to create knowledge entry");
      }
      const doc: KnowledgeDocument = await res.json();
      setDocuments((prev) => [...prev, doc]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingFile(false);
    }
  };

  const deleteDocument = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/api/knowledge/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch {
      setError("Failed to delete document");
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFile(file);
      e.target.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-xl font-bold">Knowledge Base</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Add URLs, PDFs, and images to help the sales agent answer questions.
          </p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {error && (
          <div className="flex items-center gap-2 bg-destructive/10 text-destructive rounded-lg px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-auto">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <section className="bg-card border border-border rounded-xl p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Link className="w-4 h-4" />
            Add a URL
          </h2>
          <div className="space-y-2">
            <Input
              value={urlTitle}
              onChange={(e) => setUrlTitle(e.target.value)}
              placeholder="Title (optional)"
              className="w-full"
            />
            <div className="flex gap-2">
              <Input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addUrl()}
                placeholder="https://example.com/house-rules"
                className="flex-1"
              />
              <Button onClick={addUrl} disabled={!urlInput.trim() || addingUrl}>
                {addingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Link"}
              </Button>
            </div>
          </div>
        </section>

        <section className="bg-card border border-border rounded-xl p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Upload a File
          </h2>
          <div
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
              dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
            } ${uploadingFile ? "opacity-50 pointer-events-none" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              className="hidden"
              onChange={handleFileChange}
            />
            {uploadingFile ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Uploading and processing…</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="flex gap-2 text-muted-foreground">
                  <FileText className="w-6 h-6" />
                  <Image className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium">Drop a file here, or click to browse</p>
                <p className="text-xs text-muted-foreground">PDF, PNG, JPG — max 20 MB</p>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">Knowledge Entries ({documents.length})</h2>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : documents.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-12 text-center text-muted-foreground text-sm">
              No knowledge entries yet. Add a URL or upload a file above.
            </div>
          ) : (
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Title / Source</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <SourceTypeBadge type={doc.sourceType} />
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="font-medium truncate">{doc.title}</p>
                        {doc.sourceUrl && doc.sourceType === "url" && (
                          <a
                            href={doc.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-muted-foreground hover:text-primary truncate block"
                          >
                            {doc.sourceUrl}
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={doc.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => deleteDocument(doc.id)}
                          className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
