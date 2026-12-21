
"use client";

import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import mammoth from "mammoth";
import { jsPDF } from "jspdf";

import {
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Upload,
  Download,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";

// ----------------------------------------------------------
// HELPERS
// ----------------------------------------------------------

function isWord(file) {
  return /\.docx$/i.test(file.name);
}

function isImage(file) {
  return /\.(jpg|jpeg|png|webp)$/i.test(file.name);
}

// ----------------------------------------------------------
// IMAGE TO PDF
// ----------------------------------------------------------

async function imageToPdf(file) {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = url;

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () =>
        reject(new Error(`Unable to load image: ${file.name}`));
    });

    const canvas = document.createElement("canvas");

    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to create image canvas.");
    }

    context.drawImage(image, 0, 0);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error("Image conversion failed.")),
        "image/png"
      );
    });

    const imageBytes = new Uint8Array(
      await blob.arrayBuffer()
    );

    const pdf = await PDFDocument.create();

    const embeddedImage = await pdf.embedPng(imageBytes);

    const page = pdf.addPage(
      embeddedImage.width > embeddedImage.height
        ? [842, 595]
        : [595, 842]
    );

    const margin = 25;

    const scale = Math.min(
      (page.getWidth() - margin * 2) /
        embeddedImage.width,
      (page.getHeight() - margin * 2) /
        embeddedImage.height
    );

    const width = embeddedImage.width * scale;
    const height = embeddedImage.height * scale;

    page.drawImage(embeddedImage, {
      x: (page.getWidth() - width) / 2,
      y: (page.getHeight() - height) / 2,
      width,
      height,
    });

    return await pdf.save();

  } finally {
    URL.revokeObjectURL(url);
  }
}

// ----------------------------------------------------------
// WORD TO PDF
// Selectable text extraction
// ----------------------------------------------------------

async function wordToPdf(file) {
  const arrayBuffer = await file.arrayBuffer();

  const result = await mammoth.extractRawText({
    arrayBuffer,
  });

  const paragraphs = (result.value || "")
    .split(/\r?\n/)
    .map((text) => text.trim())
    .filter(Boolean);

  if (!paragraphs.length) {
    throw new Error(
      "No readable text found in the Word document."
    );
  }

  const pdf = new jsPDF({
    format: "a4",
    unit: "pt",
  });

  const margin = 45;

  const pageHeight = pdf.internal.pageSize.getHeight();
  const pageWidth = pdf.internal.pageSize.getWidth();

  let y = margin;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);

  for (const paragraph of paragraphs) {
    const lines = pdf.splitTextToSize(
      paragraph,
      pageWidth - margin * 2
    );

    for (const line of lines) {
      if (y + 16 > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }

      pdf.text(line, margin, y);
      y += 16;
    }

    y += 8;
  }

  return new Uint8Array(
    pdf.output("arraybuffer")
  );
}

// ==========================================================
// MAIN COMPONENT
// ==========================================================

export default function AddToPdf({
  files = [],
  onComplete,
  onError,
  LoadingComponent,
}) {
  const pdfFile = files[0];

  const [sourceFiles, setSourceFiles] = useState([]);
  const [insertAfter, setInsertAfter] = useState("0");

  const [pageCount, setPageCount] = useState(null);

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // --------------------------------------------------------
  // READ PDF PAGE COUNT
  // --------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function readPdf() {
      if (!pdfFile) {
        setPageCount(null);
        return;
      }

      setPageCount(null);
      setError("");
      setInsertAfter("0");

      try {
        const pdf = await PDFDocument.load(
          await pdfFile.arrayBuffer()
        );

        if (!cancelled) {
          setPageCount(pdf.getPageCount());
        }

      } catch {
        if (!cancelled) {
          setPageCount(null);
          setError("Unable to read the uploaded PDF.");
        }
      }
    }

    readPdf();

    return () => {
      cancelled = true;
    };
  }, [pdfFile]);

  // --------------------------------------------------------
  // SELECT SOURCE FILES
  // --------------------------------------------------------

  function handleFiles(event) {
    const selected = Array.from(
      event.target.files || []
    );

    const valid = selected.filter(
      (file) => isWord(file) || isImage(file)
    );

    if (valid.length !== selected.length) {
      setError(
        "Only DOCX, JPG, JPEG, PNG and WebP files are supported."
      );
    } else {
      setError("");
    }

    setSuccess("");

    setSourceFiles((current) => [
      ...current,
      ...valid,
    ]);

    event.target.value = "";
  }

  // --------------------------------------------------------
  // REMOVE FILE
  // --------------------------------------------------------

  function removeFile(index) {
    setSourceFiles((current) =>
      current.filter((_, i) => i !== index)
    );

    setError("");
    setSuccess("");
  }

  // --------------------------------------------------------
  // ADD TO EXISTING PDF
  // --------------------------------------------------------

  async function handleAddToPdf() {
    if (!pdfFile || !sourceFiles.length) {
      setError(
        "Please upload a PDF and at least one Word document or image."
      );
      return;
    }

    if (pageCount === null) {
      setError("Unable to determine the PDF page count.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      // ----------------------------------------------------
      // LOAD ORIGINAL PDF
      // ----------------------------------------------------

      setProgress("Reading existing PDF...");

      const original = await PDFDocument.load(
        await pdfFile.arrayBuffer()
      );

      const output = await PDFDocument.create();

      const totalPages = original.getPageCount();

      const position = Math.max(
        0,
        Math.min(totalPages, Number(insertAfter))
      );

      // ----------------------------------------------------
      // CONVERT SOURCE FILES
      // ----------------------------------------------------

      const insertedPages = [];

      for (let i = 0; i < sourceFiles.length; i++) {
        const file = sourceFiles[i];

        setProgress(
          `Processing file ${i + 1} of ${sourceFiles.length}: ${file.name}`
        );

        const bytes = isWord(file)
          ? await wordToPdf(file)
          : await imageToPdf(file);

        const sourcePdf = await PDFDocument.load(bytes);

        const copiedPages = await output.copyPages(
          sourcePdf,
          sourcePdf.getPageIndices()
        );

        insertedPages.push(...copiedPages);
      }

      // ----------------------------------------------------
      // INSERT NEW PAGES
      // ----------------------------------------------------

      setProgress("Combining PDF pages...");

      for (let i = 0; i <= totalPages; i++) {
        if (i === position) {
          for (const page of insertedPages) {
            output.addPage(page);
          }
        }

        if (i < totalPages) {
          const [page] = await output.copyPages(
            original,
            [i]
          );

          output.addPage(page);
        }
      }

      // ----------------------------------------------------
      // EXPORT UPDATED PDF
      // ----------------------------------------------------

      setProgress("Preparing your updated PDF...");

      const pdfBytes = await output.save();

      const blob = new Blob([pdfBytes], {
        type: "application/pdf",
      });

      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

const filename = `${pdfFile.name.replace(/\.pdf$/i, "")}-updated-${timestamp}.pdf`;

      onComplete?.({
        blob,
        filename,
        pages: output.getPageCount(),
        size: blob.size,
      });

      setSuccess("Your updated PDF is ready!");

    } catch (err) {
      const message =
        err?.message ||
        "Something went wrong while updating the PDF.";

      setError(message);

      onError?.(message);

    } finally {
      setLoading(false);
      setProgress("");
    }
  }

  // ========================================================
  // USER INTERFACE
  // ========================================================

  return (
    <div className="space-y-5 text-slate-100">

      {/* HEADER */}

      <div className="flex items-center gap-3">

        <div className="rounded-xl bg-blue-500/15 p-3 text-blue-400">
          <FilePlus2 className="h-6 w-6" />
        </div>

        <div>
          <h2 className="font-semibold text-white">
            Add Word or Image to PDF
          </h2>

          <p className="text-sm text-slate-400">
            Insert documents or images into your existing PDF.
          </p>
        </div>

      </div>

      {/* EXISTING PDF */}

      <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">

        <p className="mb-2 text-sm font-medium">
          Existing PDF
        </p>

        {pdfFile ? (

          <div className="flex items-center gap-3">

            <FileText className="h-6 w-6 shrink-0 text-blue-400" />

            <div className="min-w-0 flex-1">

              <p className="truncate text-sm">
                {pdfFile.name}
              </p>

              <p className="text-xs text-slate-400">
                {pageCount !== null
                  ? `${pageCount} pages`
                  : "Reading PDF pages..."}
              </p>

            </div>

          </div>

        ) : (

          <p className="text-sm text-red-300">
            Upload your existing PDF using the main uploader.
          </p>

        )}

      </div>

      {/* SOURCE FILES */}

      <div className="space-y-3">

        <p className="text-sm font-medium">
          Word documents or images
        </p>

        <label
          className={`
            flex cursor-pointer flex-col items-center
            justify-center rounded-xl border border-dashed
            border-blue-400/40 bg-blue-500/5 p-7
            text-center transition hover:bg-blue-500/10
            ${loading ? "pointer-events-none opacity-50" : ""}
          `}
        >

          <Upload className="mb-2 h-7 w-7 text-blue-400" />

          <span className="text-sm font-medium">
            Choose Word or image files
          </span>

          <span className="mt-1 text-xs text-slate-400">
            DOCX, JPG, JPEG, PNG, WebP · Multiple files supported
          </span>

          <input
            type="file"
            accept=".docx,.jpg,.jpeg,.png,.webp"
            multiple
            onChange={handleFiles}
            disabled={loading}
            className="hidden"
          />

        </label>

        {/* FILE LIST */}

        {sourceFiles.map((file, index) => (

          <div
            key={`${file.name}-${index}`}
            className="flex items-center gap-3 rounded-xl bg-slate-800 p-3"
          >

            {isWord(file) ? (
              <FileText className="h-5 w-5 shrink-0 text-blue-400" />
            ) : (
              <ImageIcon className="h-5 w-5 shrink-0 text-purple-400" />
            )}

            <span className="min-w-0 flex-1 truncate text-sm">
              {file.name}
            </span>

            <button
              type="button"
              onClick={() => removeFile(index)}
              disabled={loading}
              className="text-slate-400 transition hover:text-red-400 disabled:opacity-40"
              aria-label={`Remove ${file.name}`}
            >
              <X className="h-4 w-4" />
            </button>

          </div>

        ))}

      </div>

      {/* INSERT POSITION */}

      {pageCount !== null && (

        <div>

          <label className="mb-2 block text-sm font-medium">
            Where should the new pages be added?
          </label>

          <select
            value={insertAfter}
            onChange={(event) =>
              setInsertAfter(event.target.value)
            }
            disabled={loading}
            className="w-full rounded-xl border border-white/10 bg-slate-800 px-3 py-3 text-sm text-white outline-none focus:border-blue-500 disabled:opacity-50"
          >

            <option value="0">
              Beginning of PDF
            </option>

            {Array.from(
              { length: pageCount },
              (_, i) => (

                <option
                  key={i + 1}
                  value={i + 1}
                >
                  After page {i + 1}
                  {i + 1 === pageCount
                    ? " (End)"
                    : ""}
                </option>

              )
            )}

          </select>

        </div>

      )}

      {/* ERROR */}

      {error && (

        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">

          <AlertCircle className="h-4 w-4 shrink-0" />

          <p className="flex-1 break-words">
            {error}
          </p>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>

        </div>

      )}

      {/* SUCCESS */}

      {success && (

        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300">

          <CheckCircle2 className="h-4 w-4 shrink-0" />

          {success}

        </div>

      )}

      {/* SHARED LOADING COMPONENT */}

      {loading && LoadingComponent && (

        <LoadingComponent
          title="Updating Your PDF"
          description="Converting your documents and combining pages into your existing PDF."
          step={progress || "Processing your files..."}
        />

      )}

      {/* ACTION */}

      <button
        type="button"
        onClick={handleAddToPdf}
        disabled={
          loading ||
          !pdfFile ||
          !sourceFiles.length ||
          pageCount === null
        }
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
      >

        {loading ? (
          <>
            <LoaderCircle className="h-5 w-5 animate-spin" />
            Processing...
          </>
        ) : (
          <>
            <Download className="h-5 w-5" />
            Add to PDF
          </>
        )}

      </button>

    </div>
  );
}
