import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Check, CloudUpload, FileText, Files, History, LockKeyhole, Upload, X } from "lucide-react";
import { cvFileUrl } from "../api";
import type { CVDocument, CVLanguage, LanguageMode } from "../types";

interface CvManagerProps {
  languageMode: LanguageMode;
  selectedLanguage: CVLanguage;
  onSelectLanguage: (language: CVLanguage) => void;
  onChangeFile: () => void;
  cvs: CVDocument[];
  uploading: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  onUpload: (language: CVLanguage, file: File) => Promise<boolean>;
  onActivate: (id: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onInspect: (cv: CVDocument) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function CvManager({
  languageMode,
  selectedLanguage,
  onSelectLanguage,
  onChangeFile,
  cvs,
  uploading,
  errorMessage,
  successMessage,
  onUpload,
  onActivate,
  onDelete,
  onInspect,
}: CvManagerProps) {
  const headingId = useId();
  const fileInputId = "cv-file";
  const fileHintId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const languages = { en: "English", es: "Spanish" };
  const activeCV = cvs.find(cv => cv.language === selectedLanguage && cv.isActive);

  function chooseFile(file: File | null) {
    onChangeFile();
    setLocalError(null);
    if (file && !/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      setLocalError("Choose a text-based PDF file.");
      file = null;
    }
    if (file && file.size > 20 * 1024 * 1024) {
      setLocalError("Choose a PDF smaller than 20 MB.");
      file = null;
    }
    setSelectedFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);
    if (!selectedFile) {
      setLocalError("Choose a PDF CV file before uploading.");
      fileInputRef.current?.focus();
      return;
    }
    const ok = await onUpload(selectedLanguage, selectedFile);
    if (ok) setSelectedFile(null);
  };

  return (
    <section className="card cv-manager" aria-labelledby={headingId}>
      <div className="card-header">
        <h2 id={headingId} className="card-title">
          <span className="title-icon"><Files /></span>
          CV documents
        </h2>
        <span className="storage-note"><LockKeyhole /> Stored locally</span>
      </div>
      <form className="upload-form" onSubmit={handleSubmit} noValidate>
        <fieldset className="choice-fieldset">
          <legend>CV language</legend>
          <div className="cv-options">
            {(["en", "es"] as const).map(lang => {
              const active = cvs.find(cv => cv.isActive && cv.language === lang);
              const required = languageMode === lang || languageMode === "both";
              return (
                <label key={lang} className="cv-option">
                  <input
                    className="visually-hidden"
                    type="radio"
                    name="cvLanguage"
                    value={lang}
                    checked={selectedLanguage === lang}
                    onChange={() => onSelectLanguage(lang)}
                    disabled={uploading}
                  />
                  <span className={`flag flag-${lang}`} aria-hidden="true" />
                  <span className="cv-option-text">
                    <strong>{languages[lang]} CV</strong>
                    <span className="muted-meta">{active?.filename ?? "No file uploaded"}</span>
                  </span>
                  <span className={`badge ${active ? "badge-ok" : required ? "badge-warn" : "badge-muted"}`}>
                    {active ? `Active v${active.version}` : required ? "Required" : "Optional"}
                  </span>
                  <span className="option-check"><Check /></span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {activeCV && (
          <div className="cv-active">
            <span className="muted-meta">
              {activeCV.pageCount} {activeCV.pageCount === 1 ? "page" : "pages"} · {formatBytes(activeCV.sizeBytes)}
            </span>
            <div className="cv-list-actions">
              <a href={cvFileUrl(activeCV.id)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                Open PDF
              </a>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onInspect(activeCV)}>
                Inspect text
              </button>
            </div>
          </div>
        )}

        <label
          className={`dropzone ${dragging ? "dragging" : ""}`}
          htmlFor={fileInputId}
          onDragOver={event => {
            event.preventDefault();
            if (!uploading) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => {
            event.preventDefault();
            setDragging(false);
            if (uploading) return;
            if (event.dataTransfer.files.length !== 1) {
              chooseFile(null);
              setLocalError("Drop one PDF at a time.");
              return;
            }
            chooseFile(event.dataTransfer.files[0]);
          }}
        >
          <input
            ref={fileInputRef}
            id={fileInputId}
            className="visually-hidden"
            type="file"
            name="file"
            accept="application/pdf,.pdf"
            aria-label={`Choose ${languages[selectedLanguage]} CV`}
            aria-describedby={fileHintId}
            disabled={uploading}
            onChange={event => chooseFile(event.target.files?.[0] ?? null)}
          />
          <span className="upload-icon">{selectedFile ? <FileText /> : <CloudUpload />}</span>
          <strong>
            {selectedFile ? selectedFile.name : dragging ? "Drop to select" : (
              <>Drag &amp; drop your CV or <span>browse files</span></>
            )}
          </strong>
          <span id={fileHintId} className="field-hint">
            {selectedFile ? `${formatBytes(selectedFile.size)} · Click to change file` : "Text-based PDF · Up to 20 MB"}
          </span>
        </label>

        {(localError || errorMessage) && (
          <div className="inline-alert alert-error" role="alert">{localError || errorMessage}</div>
        )}
        {successMessage && !selectedFile && !localError && (
          <div className="inline-alert alert-success" role="status">{successMessage}</div>
        )}
        {selectedFile && (
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" disabled={uploading} onClick={() => chooseFile(null)}>
              <X /> Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={uploading}>
              <Upload /> {uploading ? "Processing…" : `Save ${languages[selectedLanguage]} CV`}
            </button>
          </div>
        )}
      </form>

      {cvs.length > 0 && (
        <details className="cv-history">
          <summary><History /> Version history ({cvs.length})</summary>
          <ul className="cv-list">
            {cvs.map((cv) => (
              <li key={cv.id} className="cv-list-item">
                <div className="cv-list-main">
                  <div className="cv-list-title-row">
                    <span className="badge badge-lang">{cv.language.toUpperCase()}</span>
                    <span className="cv-filename">{cv.filename}</span>
                    <span className="muted-meta">v{cv.version}</span>
                    {cv.isActive && <span className="badge badge-ok">Active</span>}
                  </div>
                  <div className="muted-meta">
                    Uploaded {formatDate(cv.createdAt)} · {cv.pageCount}{" "}
                    {cv.pageCount === 1 ? "page" : "pages"} · {formatBytes(cv.sizeBytes)} ·{" "}
                    {cv.extractedChars.toLocaleString()} chars · SHA-256 {cv.sha256.slice(0, 10)}
                  </div>
                </div>
                <div className="cv-list-actions">
                  <a
                    href={cvFileUrl(cv.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    Open PDF
                  </a>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onInspect(cv)}
                  >
                    Text
                  </button>
                  {!cv.isActive && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onActivate(cv.id)}
                    >
                      Set active
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost-danger btn-sm"
                    onClick={() => onDelete(cv.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
