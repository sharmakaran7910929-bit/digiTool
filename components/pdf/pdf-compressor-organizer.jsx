 "use client";

import { useEffect, useRef, useState } from "react";
import {
  FileText,
  FileImage,
  FilePlus2,
  Upload,
  X,
  ArrowUp,
  ArrowDown,
  Download,
  ShieldCheck,
  FileType,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Settings2,
  Eye,
  Files,
} from "lucide-react";
import TypingGradientText from "../TypingGradientText";
const ACCEPTED_WORD = [
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const ACCEPTED_IMAGE = ["image/jpeg", "image/png"];

const MAX_PDF_SIZE = 50 * 1024 * 1024;
const MAX_ADDED_FILE_SIZE = 20 * 1024 * 1024;

function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileType(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "pdf") return "PDF";
  if (extension === "doc" || extension === "docx") return "WORD";
  if (["jpg", "jpeg", "png"].includes(extension)) return "IMAGE";

  return "UNKNOWN";
}

function isValidAddedFile(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();

  const validWord =
    ["doc", "docx"].includes(extension) &&
    (ACCEPTED_WORD.includes(file.type) ||
      file.type === "" ||
      file.type === "application/octet-stream");

  const validImage =
    ["jpg", "jpeg", "png"].includes(extension) &&
    (ACCEPTED_IMAGE.includes(file.type) || file.type === "");

  return validWord || validImage;
}

export default function PDFOrganizer() {
  const pdfInputRef = useRef(null);
  const filesInputRef = useRef(null);

  const [pdf, setPdf] = useState(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState("");
  const [addedFiles, setAddedFiles] = useState([]);
  const [balancedCompression, setBalancedCompression] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [resultUrl, setResultUrl] = useState("");

  useEffect(() => {
    if (!pdf) {
      setPdfPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(pdf);
    setPdfPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [pdf]);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  function handlePDFSelection(event) {
    const file = event.target.files?.[0];

    setError("");
    setSuccess("");

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a valid PDF file.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PDF_SIZE) {
      setError("PDF size must not exceed 50 MB.");
      event.target.value = "";
      return;
    }

    setPdf(file);
    setSuccess("");
    event.target.value = "";
  }

  function handleAdditionalFiles(event) {
    const selected = Array.from(event.target.files || []);

    setError("");
    setSuccess("");

    if (!selected.length) return;

    const validFiles = [];
    const rejectedFiles = [];

    for (const file of selected) {
      if (!isValidAddedFile(file)) {
        rejectedFiles.push(file.name);
        continue;
      }

      if (file.size > MAX_ADDED_FILE_SIZE) {
        rejectedFiles.push(`${file.name} (over 20 MB)`);
        continue;
      }

      validFiles.push({
        id: crypto.randomUUID(),
        file,
        type: getFileType(file),
        preview: file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : null,
      });
    }

    if (rejectedFiles.length) {
      setError(
        `Some files were not accepted: ${rejectedFiles.join(", ")}. Only DOC, DOCX, JPG, JPEG and PNG are allowed.`
      );
    }

    if (validFiles.length) {
      setAddedFiles((previous) => [...previous, ...validFiles]);
    }

    event.target.value = "";
  }

  function removeFile(id) {
    setAddedFiles((previous) => {
      const fileToRemove = previous.find((item) => item.id === id);

      if (fileToRemove?.preview) {
        URL.revokeObjectURL(fileToRemove.preview);
      }

      return previous.filter((item) => item.id !== id);
    });
  }

  function moveFile(index, direction) {
    setAddedFiles((previous) => {
      const next = [...previous];
      const targetIndex = index + direction;

      if (targetIndex < 0 || targetIndex >= next.length) {
        return previous;
      }

      [next[index], next[targetIndex]] = [
        next[targetIndex],
        next[index],
      ];

      return next;
    });
  }

  async function processPDF() {
    if (!pdf) {
      setError("Please upload an existing PDF first.");
      return;
    }

    if (!addedFiles.length && !balancedCompression) {
      setError("Please add files or enable compression.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();

      formData.append("pdf", pdf);
      formData.append(
        "balancedCompression",
        String(balancedCompression)
      );

      addedFiles.forEach((item, index) => {
        formData.append("files", item.file);
        formData.append(
          `fileOrder[${index}]`,
          String(index)
        );
      });

      const response = await fetch("/api/pdf/organizer", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Unable to process PDF.");
      }

      const blob = await response.blob();
      const newUrl = URL.createObjectURL(blob);

      setResultUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return newUrl;
      });

      setSuccess("Your PDF has been processed successfully.");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function downloadPDF() {
    if (!resultUrl) return;

    const link = document.createElement("a");
    link.href = resultUrl;
    link.download = "digitool-modified.pdf";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <main className="min-h-screen bg-[#080d18] px-4 py-8 text-white sm:px-6 lg:py-10">
      <div className="mx-auto w-full max-w-7xl">
        {/* Page heading */}
        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-400/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-blue-300">
            <Files size={14} />
            PDF WORKSPACE
          </div>
         <h1 className="text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
  
  <TypingGradientText
    texts={[
      "Your Way",
      "More Easily",
      "With Flexibility",
      "Like a Pro",
      'Add Image to PDF',
      'Add Word Doc to PDF'
    ]}
    typingSpeed={150}
    deletingSpeed={40}
    pauseDuration={1500}
    className="inline-block"
  />
</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
            Add documents and images, arrange your content, preview your files,
            and choose the options for your final PDF.
          </p>
        </header>

        {/* Alerts */}
        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 size={19} />
            <p>{success}</p>
          </div>
        )}

        {/* Centered two-column workspace */}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.85fr)]">
          {/* LEFT: file selection and preview workspace */}
          <section className="min-w-0 space-y-6">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#101827]">
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-red-500/10 p-2.5 text-red-400">
                    <FileText size={21} />
                  </div>
                  <div>
                    <h2 className="font-bold">PDF Preview</h2>
                    <p className="text-xs text-slate-500">
                      Your original document
                    </p>
                  </div>
                </div>
                {pdf && (
                  <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                    PDF selected
                  </span>
                )}
              </div>

              <div className="p-4 sm:p-5">
                {!pdf ? (
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="flex min-h-[300px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-[#080d18] px-5 py-10 text-center transition hover:border-blue-500 hover:bg-blue-500/5"
                  >
                    <div className="mb-4 rounded-2xl bg-blue-500/10 p-4 text-blue-400">
                      <Upload size={30} />
                    </div>
                    <span className="font-semibold">Choose an existing PDF</span>
                    <span className="mt-2 text-sm text-slate-500">
                      Select a PDF to see its preview here
                    </span>
                    <span className="mt-4 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">
                      Browse PDF
                    </span>
                    <span className="mt-3 text-xs text-slate-600">
                      PDF format · Maximum 50 MB
                    </span>
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0a1220] p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText size={25} className="shrink-0 text-red-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{pdf.name}</p>
                          <p className="text-xs text-slate-500">{formatSize(pdf.size)}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => pdfInputRef.current?.click()}
                          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-blue-500 hover:text-blue-300"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => setPdf(null)}
                          aria-label="Remove PDF"
                          className="rounded-lg p-2 text-slate-500 transition hover:bg-red-500/10 hover:text-red-400"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#080d18]">
                      {pdfPreviewUrl ? (
                        <iframe
                          title="Original PDF preview"
                          src={pdfPreviewUrl}
                          className="h-[420px] w-full sm:h-[560px]"
                        />
                      ) : (
                        <div className="flex h-[420px] items-center justify-center text-sm text-slate-500">
                          Preparing preview...
                        </div>
                      )}
                    </div>
                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      <Eye size={14} />
                      Preview of the original PDF. Added files are listed below.
                    </p>
                  </div>
                )}

                <input
                  ref={pdfInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handlePDFSelection}
                  className="hidden"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-blue-500/10 p-2.5 text-blue-400">
                    <FilePlus2 size={21} />
                  </div>
                  <div>
                    <h2 className="font-bold">Add Documents & Images</h2>
                    <p className="text-xs text-slate-500">
                      Select files to insert into your PDF
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
                  {addedFiles.length} selected
                </span>
              </div>

              <button
                type="button"
                onClick={() => filesInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-[#080d18] px-5 py-8 text-center transition hover:border-blue-500 hover:bg-blue-500/5"
              >
                <Upload size={27} className="mb-3 text-blue-400" />
                <span className="font-semibold">Add files to your workspace</span>
                <span className="mt-1 text-sm text-slate-500">
                  DOC · DOCX · JPG · JPEG · PNG
                </span>
                <span className="mt-1 text-xs text-slate-600">
                  Maximum 20 MB per file
                </span>
              </button>

              <input
                ref={filesInputRef}
                type="file"
                multiple
                accept=".doc,.docx,.jpg,.jpeg,.png"
                onChange={handleAdditionalFiles}
                className="hidden"
              />

              {addedFiles.length > 0 ? (
                <div className="mt-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-200">
                      Workspace files
                    </h3>
                    <span className="text-xs text-slate-500">
                      Use arrows to set insertion order
                    </span>
                  </div>
                  <div className="space-y-3">
                    {addedFiles.map((item, index) => (
                      <div
                        key={item.id}
                        className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-800 bg-[#0a1220] p-3"
                      >
                        {item.preview ? (
                          <img
                            src={item.preview}
                            alt={item.file.name}
                            className="h-12 w-12 shrink-0 rounded-lg border border-slate-700 object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
                            <FileType size={20} />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-200">
                            {item.file.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.type} · {formatSize(item.file.size)}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveFile(index, -1)}
                            disabled={index === 0}
                            aria-label="Move up"
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFile(index, 1)}
                            disabled={index === addedFiles.length - 1}
                            aria-label="Move down"
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
                          >
                            <ArrowDown size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFile(item.id)}
                            aria-label="Remove file"
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
                          >
                            <X size={17} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-slate-800/80 bg-[#0a1220] px-4 py-5 text-center">
                  <Files size={22} className="mx-auto mb-2 text-slate-600" />
                  <p className="text-sm font-medium text-slate-400">
                    No additional files yet
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Your selected documents and images will appear here
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: user options and actions */}
          <aside className="min-w-0 space-y-6 lg:sticky lg:top-6">
            <section className="rounded-2xl border border-slate-800 bg-[#101827] p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-xl bg-violet-500/10 p-2.5 text-violet-400">
                  <Settings2 size={21} />
                </div>
                <div>
                  <h2 className="font-bold">Processing Options</h2>
                  <p className="text-xs text-slate-500">
                    Choose how to prepare your PDF
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0a1220] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <RefreshCw size={17} className="text-violet-400" />
                      <h3 className="text-sm font-bold">Balanced Compression</h3>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Optimize the final PDF while maintaining reasonable visual quality.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={balancedCompression}
                    onClick={() =>
                      setBalancedCompression((previous) => !previous)
                    }
                    className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${
                      balancedCompression ? "bg-blue-600" : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                        balancedCompression ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#101827] p-3 text-xs leading-5 text-slate-500">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-400" />
                  Compression is applied during processing. Results depend on the document contents.
                </div>
              </div>

              <div className="mt-5 space-y-3 rounded-xl border border-slate-800 bg-[#0a1220] p-4">
                <h3 className="text-sm font-bold text-slate-200">Workspace Summary</h3>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Original PDF</span>
                  <span className={pdf ? "font-medium text-emerald-300" : "text-slate-600"}>
                    {pdf ? "Added" : "Not selected"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Additional files</span>
                  <span className="font-medium text-slate-200">{addedFiles.length}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Compression</span>
                  <span className="font-medium text-slate-200">
                    {balancedCompression ? "Enabled" : "Disabled"}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-[#101827] p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="font-bold">Generate Your PDF</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Apply your selected options and create the modified document.
                </p>
              </div>

              <button
                type="button"
                onClick={processPDF}
                disabled={loading || !pdf}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    Processing PDF...
                  </>
                ) : (
                  <>
                    <FilePlus2 size={18} />
                    Process PDF
                  </>
                )}
              </button>

              {!pdf && (
                <p className="mt-3 text-center text-xs text-slate-600">
                  Upload an existing PDF to enable processing
                </p>
              )}

              {resultUrl && (
                <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-300">
                    <CheckCircle2 size={18} />
                    Your PDF is ready!
                  </div>
                  <button
                    type="button"
                    onClick={downloadPDF}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <Download size={18} />
                    Download PDF
                  </button>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800 bg-[#0d1523] p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-300">
                Supported Formats
              </h3>
              <div className="flex flex-wrap gap-2">
                {["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"].map((format) => (
                  <span
                    key={format}
                    className="rounded-lg border border-slate-700 bg-[#101827] px-3 py-1.5 text-xs font-semibold text-slate-400"
                  >
                    {format}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-600">
                Excel, WebP, AVIF and other unsupported formats are not accepted.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
