
"use client";

import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";

import {
  FileText,
  Minimize2,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Info,
  HardDrive,
  ArrowDown,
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
  return `${baseName}-compressed.pdf`;
};

// ============================================================
// COMPRESS PDF COMPONENT
// ============================================================

export default function CompressPdf({
  files = [],
  onComplete,
  onError,
  LoadingComponent,
}) {
  const file = files[0];

  const [isProcessing, setIsProcessing] = useState(false);

  const [processingError, setProcessingError] = useState("");
  const [compressionResult, setCompressionResult] = useState(null);

  // ----------------------------------------------------------
  // RESET RESULT WHEN INPUT FILE CHANGES
  // ----------------------------------------------------------

  useEffect(() => {
    setProcessingError("");
    setCompressionResult(null);
  }, [file]);

  // ----------------------------------------------------------
  // ALLOW BROWSER TO PAINT LOADING SCREEN
  // ----------------------------------------------------------

  const waitForBrowserPaint = () => {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  };

  // ----------------------------------------------------------
  // COMPRESS PDF
  // ----------------------------------------------------------

  const handleCompressPdf = async () => {
    if (!file || isProcessing) return;

    setIsProcessing(true);
    setProcessingError("");
    setCompressionResult(null);

    try {
      await waitForBrowserPaint();

      // ------------------------------------------------------
      // READ ORIGINAL PDF
      // ------------------------------------------------------

      const originalBuffer = await file.arrayBuffer();

      if (!originalBuffer.byteLength) {
        throw new Error("The selected PDF file is empty.");
      }

      // ------------------------------------------------------
      // LOAD PDF DOCUMENT
      // ------------------------------------------------------

      let pdfDocument;

      try {
        pdfDocument = await PDFDocument.load(originalBuffer);
      } catch {
        throw new Error(
          "Unable to read this PDF. It may be damaged, encrypted, or unsupported."
        );
      }

      const originalPages = pdfDocument.getPageCount();

      if (originalPages === 0) {
        throw new Error("The selected PDF does not contain any pages.");
      }

      // ------------------------------------------------------
      // SAVE WITH OBJECT STREAM OPTIMIZATION
      // ------------------------------------------------------

      const compressedBytes = await pdfDocument.save({
        useObjectStreams: true,
      });

      if (!compressedBytes || compressedBytes.length === 0) {
        throw new Error("Unable to generate the optimized PDF.");
      }

      // ------------------------------------------------------
      // VERIFY GENERATED PDF
      // ------------------------------------------------------

      const verificationPdf = await PDFDocument.load(compressedBytes);

      const verifiedPages = verificationPdf.getPageCount();

      if (verifiedPages !== originalPages) {
        throw new Error(
          "The optimized PDF failed page-count verification."
        );
      }

      // ------------------------------------------------------
      // COMPARE FILE SIZES
      // ------------------------------------------------------

      const originalSize = file.size;
      const optimizedSize = compressedBytes.byteLength;

      const savedBytes = originalSize - optimizedSize;

      // Do not provide a larger file as a compressed result.
      if (savedBytes <= 0) {
        setCompressionResult({
          reduced: false,
          originalSize,
          optimizedSize,
          savedBytes: 0,
          reductionPercent: 0,
          pages: originalPages,
        });

        return;
      }

      const reductionPercent = (
        (savedBytes / originalSize) *
        100
      ).toFixed(2);

      // ------------------------------------------------------
      // CREATE OUTPUT BLOB
      // ------------------------------------------------------

      const outputBuffer = compressedBytes.buffer.slice(
        compressedBytes.byteOffset,
        compressedBytes.byteOffset + compressedBytes.byteLength
      );

      const blob = new Blob([outputBuffer], {
        type: "application/pdf",
      });

      if (!blob.size) {
        throw new Error("The optimized PDF is empty.");
      }

      // ------------------------------------------------------
      // SAVE COMPRESSION RESULT
      // ------------------------------------------------------

      setCompressionResult({
        reduced: true,
        originalSize,
        optimizedSize,
        savedBytes,
        reductionPercent,
        pages: verifiedPages,
      });

      // ------------------------------------------------------
      // SEND RESULT TO PARENT
      // ------------------------------------------------------

      onComplete?.({
        blob,
        filename: getOutputFilename(file.name),
        size: blob.size,
        pages: verifiedPages,
        originalSize,
        savedBytes,
        reductionPercent: Number(reductionPercent),
      });

    } catch (error) {
      console.error("PDF compression error:", error);

      const message =
        error?.message || "Unable to optimize the selected PDF.";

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
        title="Optimizing PDF"
        description="Rebuilding your PDF document using structural optimization while preserving its pages."
        step="Optimizing PDF structure and verifying output..."
      />
    ) : (
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#111a2b] p-8 text-center">
        <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-blue-400" />

        <p className="mt-3 text-sm text-slate-300">
          Optimizing your PDF...
        </p>
      </div>
    );
  }

  // ==========================================================
  // FILE VALIDATION
  // ==========================================================

  if (!file) return null;

  // ==========================================================
  // USER INTERFACE
  // ==========================================================

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#111a2b] p-5 sm:p-6">

      {/* HEADER */}

      <div className="mb-6 flex items-center gap-3">

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10">
          <Minimize2 className="h-5 w-5 text-blue-400" />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-white">
            Compress PDF
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Optimize your PDF document without rasterizing its pages.
          </p>
        </div>

      </div>

      {/* INPUT FILE */}

      <div className="mb-5 rounded-xl border border-slate-800 bg-[#0b1322] p-4">

        <div className="flex items-center gap-3">

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-500/10">
            <FileText className="h-5 w-5 text-red-400" />
          </div>

          <div className="min-w-0 flex-1">

            <p className="truncate text-sm font-medium text-slate-200">
              {file.name}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Original size: {formatBytes(file.size)}
            </p>

          </div>

          <HardDrive className="h-5 w-5 shrink-0 text-slate-500" />

        </div>

      </div>

      {/* OPTIMIZATION INFORMATION */}

      <div className="mb-5 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">

        <div className="flex items-start gap-3">

          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />

          <div>

            <p className="text-sm font-medium text-blue-300">
              Lossless structural optimization
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              The PDF is rebuilt using object-stream optimization.
              Page content is not converted into images, helping
              preserve existing text, selectable content, and vector
              elements.
            </p>

          </div>

        </div>

      </div>

      {/* IMPORTANT LIMITATION */}

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-slate-700 bg-[#0b1322] p-4">

        <Info className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />

        <p className="text-xs leading-relaxed text-slate-400">
          Actual size reduction depends on the original PDF structure.
          Already optimized PDFs or PDFs containing large embedded
          images may show little or no reduction. This method does not
          downsample or recompress embedded images.
        </p>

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

      {/* NO SIZE REDUCTION */}

      {compressionResult && !compressionResult.reduced && (
        <div className="mb-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

          <div className="flex items-start gap-3">

            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />

            <div>

              <p className="text-sm font-semibold text-amber-300">
                No size reduction achieved
              </p>

              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                This PDF is already efficiently structured, or its
                content does not benefit from this optimization method.
                Your original document has not been replaced.
              </p>

              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Original file size
                </span>

                <span className="font-medium text-slate-300">
                  {formatBytes(compressionResult.originalSize)}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Optimized file size
                </span>

                <span className="font-medium text-slate-300">
                  {formatBytes(compressionResult.optimizedSize)}
                </span>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* SUCCESSFUL COMPRESSION DETAILS */}

      {compressionResult?.reduced && (
        <div className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">

          <div className="mb-4 flex items-center gap-2">

            <CheckCircle2 className="h-5 w-5 text-emerald-400" />

            <p className="text-sm font-semibold text-emerald-300">
              Optimization completed
            </p>

          </div>

          <div className="grid grid-cols-2 gap-3">

            <div className="rounded-lg bg-[#0b1322] p-3">
              <p className="text-[11px] text-slate-500">
                Original size
              </p>

              <p className="mt-1 text-sm font-semibold text-slate-200">
                {formatBytes(compressionResult.originalSize)}
              </p>
            </div>

            <div className="rounded-lg bg-[#0b1322] p-3">
              <p className="text-[11px] text-slate-500">
                Optimized size
              </p>

              <p className="mt-1 text-sm font-semibold text-emerald-300">
                {formatBytes(compressionResult.optimizedSize)}
              </p>
            </div>

          </div>

          <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-500/10 p-3">

            <div className="flex items-center gap-2">
              <ArrowDown className="h-4 w-4 text-emerald-400" />

              <span className="text-xs text-slate-300">
                Space saved
              </span>
            </div>

            <div className="text-right">
              <p className="text-sm font-bold text-emerald-300">
                {compressionResult.reductionPercent}%
              </p>

              <p className="text-[10px] text-slate-500">
                {formatBytes(compressionResult.savedBytes)}
              </p>
            </div>

          </div>

        </div>
      )}

      {/* COMPRESS BUTTON */}

      <button
        type="button"
        onClick={handleCompressPdf}
        disabled={isProcessing}
        className="
          flex w-full items-center justify-center gap-2
          rounded-xl bg-blue-600 px-5 py-3.5
          text-sm font-semibold text-white
          transition-colors hover:bg-blue-500
          disabled:cursor-not-allowed disabled:opacity-40
        "
      >
        <Minimize2 className="h-5 w-5" />
        Optimize PDF
      </button>

     

    </section>
  );
}
