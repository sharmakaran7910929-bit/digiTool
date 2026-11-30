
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
  Image as ImageIcon,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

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

export default function PDFManagerV2() {
  const pdfInputRef = useRef(null);
  const filesInputRef = useRef(null);

  const [pdf, setPdf] = useState(null);
  const [addedFiles, setAddedFiles] = useState([]);
  const [balancedCompression, setBalancedCompression] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [resultUrl, setResultUrl] = useState("");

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

      const response = await fetch("/api/pdf/manager-v2", {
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
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">

        {/* Header */}
        <div className="mb-10 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
            <FilePlus2 size={16} />
            PDF MANAGER V2
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Manage Your PDF
            <span className="block bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
              Your Way
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Add Word documents and images to an existing PDF,
            organize your content, and optimize your final document.
          </p>
        </div>

        {/* Error and success */}
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle2 size={20} />
            {success}
          </div>
        )}

        {/* Existing PDF */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-red-50 p-3 text-red-600">
              <FileText size={23} />
            </div>

            <div>
              <h2 className="text-lg font-bold">1. Upload Existing PDF</h2>
              <p className="text-sm text-slate-500">
                Select the PDF you want to modify.
              </p>
            </div>
          </div>

          {!pdf ? (
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-10 transition hover:border-blue-400 hover:bg-blue-50"
            >
              <Upload size={32} className="mb-3 text-blue-600" />
              <span className="font-semibold">Choose PDF File</span>
              <span className="mt-1 text-sm text-slate-500">
                PDF format · Maximum 50 MB
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="shrink-0 text-red-600" size={28} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{pdf.name}</p>
                  <p className="text-sm text-slate-500">
                    {formatSize(pdf.size)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPdf(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-red-600"
                aria-label="Remove PDF"
              >
                <X size={20} />
              </button>
            </div>
          )}

          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handlePDFSelection}
            className="hidden"
          />
        </section>

        {/* Add documents and images */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <FilePlus2 size={23} />
            </div>

            <div>
              <h2 className="text-lg font-bold">2. Add Documents & Images</h2>
              <p className="text-sm text-slate-500">
                Select Word documents or images to insert into your PDF.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => filesInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-10 transition hover:border-blue-400 hover:bg-blue-50"
          >
            <Upload size={32} className="mb-3 text-blue-600" />
            <span className="font-semibold">Add Files</span>
            <span className="mt-1 text-center text-sm text-slate-500">
              DOC · DOCX · JPG · JPEG · PNG
            </span>
            <span className="mt-1 text-xs text-slate-400">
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

          {/* File list */}
          {addedFiles.length > 0 && (
            <div className="mt-7">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold">Selected Files</h3>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  {addedFiles.length} files
                </span>
              </div>

              <div className="space-y-3">
                {addedFiles.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      {item.type === "IMAGE" ? (
                        <FileImage size={19} />
                      ) : (
                        <FileType size={19} />
                      )}
                    </div>

                    {item.preview && (
                      <img
                        src={item.preview}
                        alt={item.file.name}
                        className="h-12 w-12 rounded-lg border border-slate-200 object-cover"
                      />
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {item.file.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.type} · {formatSize(item.file.size)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveFile(index, -1)}
                        disabled={index === 0}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                        aria-label="Move up"
                      >
                        <ArrowUp size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => moveFile(index, 1)}
                        disabled={index === addedFiles.length - 1}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                        aria-label="Move down"
                      >
                        <ArrowDown size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => removeFile(item.id)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        aria-label="Remove file"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-3 text-xs text-slate-500">
                Use the arrows to arrange the order in which added files
                should appear in the final PDF.
              </p>
            </div>
          )}
        </section>

        {/* Compression */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
                <RefreshCw size={22} />
              </div>

              <div>
                <h2 className="font-bold">3. Balanced PDF Compression</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Optimize the final PDF while maintaining reasonable visual quality.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={balancedCompression}
              onClick={() =>
                setBalancedCompression((previous) => !previous)
              }
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                balancedCompression ? "bg-blue-600" : "bg-slate-300"
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
                  balancedCompression ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">
            <ShieldCheck size={17} className="mt-0.5 shrink-0 text-green-600" />
            Compression will be applied during PDF processing. Actual
            compression results depend on the document contents.
          </div>
        </section>

        {/* Process */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="mb-2 text-lg font-bold">4. Generate Your PDF</h2>
          <p className="mb-5 text-sm text-slate-500">
            Your selected files will be combined into one PDF document.
          </p>

          <button
            type="button"
            onClick={processPDF}
            disabled={loading || !pdf}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-4 font-bold text-white shadow-lg shadow-blue-100 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <RefreshCw size={20} className="animate-spin" />
                Processing PDF...
              </>
            ) : (
              <>
                <FilePlus2 size={20} />
                Process PDF
              </>
            )}
          </button>

          {resultUrl && (
            <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-5">
              <div className="mb-4 flex items-center gap-2 font-semibold text-green-800">
                <CheckCircle2 size={20} />
                Your PDF is ready!
              </div>

              <button
                type="button"
                onClick={downloadPDF}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 font-semibold text-white transition hover:bg-green-700"
              >
                <Download size={19} />
                Download PDF
              </button>
            </div>
          )}
        </section>

        {/* Supported formats */}
        <div className="mt-8 rounded-xl bg-slate-100 p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-700">
            Supported File Formats
          </h3>

          <div className="flex flex-wrap gap-2">
            {["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"].map((format) => (
              <span
                key={format}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                {format}
              </span>
            ))}
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Excel, WebP, AVIF and other unsupported formats are not accepted.
          </p>
        </div>

      </div>
    </main>
  );
}
