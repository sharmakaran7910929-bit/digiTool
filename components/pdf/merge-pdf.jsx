
"use client";

import { useState } from "react";
import { PDFDocument } from "pdf-lib";

import {
  FileText,
  Combine,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

// ============================================================
// HELPERS
// ============================================================

const formatBytes = (bytes) => {
  if (!bytes) return "0 KB";

  const units = ["B", "KB", "MB", "GB"];

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
};

const getOutputFilename = (filename = "document.pdf") => {
  const baseName = filename.replace(/\.pdf$/i, "");

  return `${baseName}-merged.pdf`;
};

// ============================================================
// MERGE PDF COMPONENT
// ============================================================

export default function MergePdf({
  files = [],
  onComplete,
  onError,
  LoadingComponent,
}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingError, setProcessingError] = useState("");

  // ----------------------------------------------------------
  // FILE INFORMATION
  // ----------------------------------------------------------

  const totalSize = files.reduce(
    (total, file) => total + file.size,
    0
  );

  const canMerge = files.length >= 2 && !isProcessing;

  // ----------------------------------------------------------
  // ALLOW LOADING UI TO RENDER BEFORE PROCESSING
  // ----------------------------------------------------------

  const waitForBrowserPaint = () => {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  };

  // ----------------------------------------------------------
  // MERGE PDF DOCUMENTS
  // ----------------------------------------------------------

  const handleMergePdf = async () => {
    if (files.length < 2 || isProcessing) return;

    setIsProcessing(true);
    setProcessingError("");

    try {
      // Give React and the browser time to display the loader.
      await waitForBrowserPaint();

      // Create the destination PDF.
      const mergedPdf = await PDFDocument.create();

      let totalPages = 0;

      // ------------------------------------------------------
      // READ AND COPY EACH PDF
      // ------------------------------------------------------

      for (const file of files) {
        if (!file || file.size <= 0) {
          throw new Error("One of the selected PDF files is empty.");
        }

        const fileBuffer = await file.arrayBuffer();

        let sourcePdf;

        try {
          sourcePdf = await PDFDocument.load(fileBuffer);
        } catch {
          throw new Error(
            `Unable to read "${file.name}". The PDF may be damaged, encrypted, or unsupported.`
          );
        }

        const pageCount = sourcePdf.getPageCount();

        if (pageCount === 0) {
          throw new Error(
            `"${file.name}" does not contain any pages.`
          );
        }

        // Copy all pages from the source PDF.
        const pageIndices = Array.from(
          { length: pageCount },
          (_, index) => index
        );

        const copiedPages = await mergedPdf.copyPages(
          sourcePdf,
          pageIndices
        );

        copiedPages.forEach((page) => {
          mergedPdf.addPage(page);
        });

        totalPages += pageCount;
      }

      // ------------------------------------------------------
      // GENERATE MERGED PDF
      // ------------------------------------------------------

      const pdfBytes = await mergedPdf.save({
        useObjectStreams: false,
      });

      // ------------------------------------------------------
      // VERIFY GENERATED PDF
      // ------------------------------------------------------

      const verificationPdf = await PDFDocument.load(pdfBytes);

      const verifiedPages = verificationPdf.getPageCount();

      if (
        verifiedPages === 0 ||
        verifiedPages !== totalPages
      ) {
        throw new Error(
          "The merged PDF could not pass page-count verification."
        );
      }

      // ------------------------------------------------------
      // CREATE OUTPUT BLOB
      // ------------------------------------------------------

      const outputBuffer = pdfBytes.buffer.slice(
        pdfBytes.byteOffset,
        pdfBytes.byteOffset + pdfBytes.byteLength
      );

      const blob = new Blob([outputBuffer], {
        type: "application/pdf",
      });

      if (!blob.size) {
        throw new Error("The generated PDF is empty.");
      }

      // ------------------------------------------------------
      // SEND RESULT TO PARENT COMPONENT
      // ------------------------------------------------------

      onComplete?.({
        blob,
        filename: getOutputFilename(files[0]?.name),
        size: blob.size,
        pages: verifiedPages,
      });

    } catch (error) {
      console.error("PDF merge error:", error);

      const message =
        error?.message || "Unable to merge the selected PDF files.";

      setProcessingError(message);
      onError?.(message);

    } finally {
      setIsProcessing(false);
    }
  };

  // ==========================================================
  // LOADING SCREEN
  // ==========================================================

  if (isProcessing) {
    return LoadingComponent ? (
      <LoadingComponent
        title="Merging PDF Documents"
        description="Combining your selected PDF files into one document."
        step="Reading PDF files and assembling pages..."
      />
    ) : (
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#111a2b] p-8 text-center">
        <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-blue-400" />

        <p className="mt-3 text-sm text-slate-300">
          Merging your PDF documents...
        </p>
      </div>
    );
  }

  // ==========================================================
  // USER INTERFACE
  // ==========================================================

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#111a2b] p-5 sm:p-6">

      {/* HEADER */}

      <div className="mb-6 flex items-center gap-3">

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10">
          <Combine className="h-5 w-5 text-blue-400" />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-white">
            Merge PDF Documents
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Combine multiple PDF files into one document.
          </p>
        </div>

      </div>

      {/* FILE SUMMARY */}

      <div className="mb-5 rounded-xl border border-slate-800 bg-[#0b1322] p-4">

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">

          <p className="text-sm font-medium text-slate-200">
            Selected Documents
          </p>

          <span className="rounded-lg bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            {files.length} {files.length === 1 ? "File" : "Files"}
          </span>

        </div>

        <div className="space-y-3">

          {files.map((file, index) => (
            <div
              key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-800 bg-[#111a2b] p-3"
            >

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-500/10">
                <FileText className="h-5 w-5 text-red-400" />
              </div>

              <div className="min-w-0 flex-1">

                <p className="truncate text-sm font-medium text-slate-200">
                  {file.name}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  PDF Document · {formatBytes(file.size)}
                </p>

              </div>

              <span className="shrink-0 text-xs font-medium text-slate-500">
                {String(index + 1).padStart(2, "0")}
              </span>

            </div>
          ))}

        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-4">

          <span className="text-xs text-slate-500">
            Total input size
          </span>

          <span className="text-sm font-semibold text-slate-200">
            {formatBytes(totalSize)}
          </span>

        </div>

      </div>

      {/* MERGE ORDER INFORMATION */}

      <div className="mb-5 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">

        <div className="flex items-start gap-3">

          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />

          <div>

            <p className="text-sm font-medium text-blue-300">
              Original file order will be preserved
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Pages will be combined in the same order as the documents
              appear above. All pages from each PDF will be included.
            </p>

          </div>

        </div>

      </div>

      {/* PROCESSING ERROR */}

      {processingError && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4">

          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />

          <p className="break-words text-sm text-red-300">
            {processingError}
          </p>

        </div>
      )}

      {/* FILE COUNT VALIDATION */}

      {files.length < 2 && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />

          <div>
            <p className="text-sm font-medium text-amber-300">
              At least two PDF files are required
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Add another PDF document to start merging.
            </p>
          </div>

        </div>
      )}

      {/* MERGE BUTTON */}

      <button
        type="button"
        onClick={handleMergePdf}
        disabled={!canMerge}
        className="
          flex w-full items-center justify-center gap-2
          rounded-xl bg-blue-600 px-5 py-3.5
          text-sm font-semibold text-white
          transition-colors
          hover:bg-blue-500
          disabled:cursor-not-allowed
          disabled:opacity-40
        "
      >
        <Combine className="h-5 w-5" />
        Merge PDF Files
        <ArrowRight className="h-4 w-4" />
      </button>

      

    </section>
  );
}
