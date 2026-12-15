
"use client";

import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";

import {
  FileText,
  Minimize2,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Info,
  HardDrive,
  ArrowDown,
  ShieldCheck,
} from "lucide-react";

// ============================================================
// PDF.JS WORKER
// ============================================================

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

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

// Convert canvas into a compressed JPEG blob.

const canvasToJpeg = (canvas, quality) => {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Unable to compress a PDF page."));
          return;
        }

        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
};

// Allow browser to paint the loading screen.

const waitForBrowserPaint = () => {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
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

  const [quality, setQuality] = useState(70);

  const [isProcessing, setIsProcessing] = useState(false);

  const [processingError, setProcessingError] = useState("");
  const [compressionResult, setCompressionResult] = useState(null);

  // ----------------------------------------------------------
  // QUALITY SETTINGS
  // ----------------------------------------------------------

  // Lower quality = lower rendering resolution and more JPEG
  // compression. Higher quality = better detail and larger files.

  const getCompressionSettings = (value) => {
    return {
      jpegQuality: value / 100,
      renderScale: 0.8 + (value / 100) * 1.2,
    };
  };

  const getQualityLabel = () => {
    if (quality <= 40) return "High compression";
    if (quality <= 75) return "Balanced";
    return "High quality";
  };

  // ----------------------------------------------------------
  // RESET WHEN INPUT FILE CHANGES
  // ----------------------------------------------------------

  useEffect(() => {
    setProcessingError("");
    setCompressionResult(null);
  }, [file]);

  // ----------------------------------------------------------
  // COMPRESS PDF
  // ----------------------------------------------------------

  const handleCompressPdf = async () => {
    if (!file || isProcessing) return;

    setIsProcessing(true);
    setProcessingError("");
    setCompressionResult(null);

    let loadingTask;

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
      // LOAD ORIGINAL PDF USING PDF.JS
      // ------------------------------------------------------

      loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(originalBuffer.slice(0)),
      });

      const pdfDocument = await loadingTask.promise;

      const originalPages = pdfDocument.numPages;

      if (!originalPages) {
        throw new Error("The selected PDF does not contain pages.");
      }

      // ------------------------------------------------------
      // GET COMPRESSION SETTINGS
      // ------------------------------------------------------

      const settings = getCompressionSettings(quality);

      // ------------------------------------------------------
      // CREATE NEW PDF
      // ------------------------------------------------------

      const outputPdf = await PDFDocument.create();

      // Reuse one canvas for all pages to reduce memory usage.

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to initialize the rendering canvas.");
      }

      // ------------------------------------------------------
      // RENDER AND COMPRESS EACH PAGE
      // ------------------------------------------------------

      for (let pageNumber = 1; pageNumber <= originalPages; pageNumber++) {
        const page = await pdfDocument.getPage(pageNumber);

        const viewport = page.getViewport({
          scale: settings.renderScale,
        });

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: context,
          viewport,
          background: "#ffffff",
        }).promise;

        // Convert rendered page into compressed JPEG.

        const jpegBlob = await canvasToJpeg(
          canvas,
          settings.jpegQuality
        );

        const jpegBytes = await jpegBlob.arrayBuffer();

        // Embed compressed JPEG into the new PDF.

        const embeddedImage = await outputPdf.embedJpg(jpegBytes);

        // Keep the original page dimensions in PDF points.

        const pageWidth = viewport.width / settings.renderScale;
        const pageHeight = viewport.height / settings.renderScale;

        const newPage = outputPdf.addPage([
          pageWidth,
          pageHeight,
        ]);

        newPage.drawImage(embeddedImage, {
          x: 0,
          y: 0,
          width: pageWidth,
          height: pageHeight,
        });

        page.cleanup();

        // Release canvas memory before rendering next page.

        canvas.width = 1;
        canvas.height = 1;
      }

      // ------------------------------------------------------
      // SAVE COMPRESSED PDF
      // ------------------------------------------------------

      const compressedBytes = await outputPdf.save({
        useObjectStreams: true,
      });

      if (!compressedBytes?.length) {
        throw new Error("Unable to generate the compressed PDF.");
      }

      // ------------------------------------------------------
      // VERIFY OUTPUT
      // ------------------------------------------------------

      const verificationPdf = await PDFDocument.load(compressedBytes);

      const verifiedPages = verificationPdf.getPageCount();

      if (verifiedPages !== originalPages) {
        throw new Error(
          "The compressed PDF failed page-count verification."
        );
      }

      // ------------------------------------------------------
      // COMPARE FILE SIZES
      // ------------------------------------------------------

      const originalSize = file.size;
      const optimizedSize = compressedBytes.byteLength;

      const savedBytes = originalSize - optimizedSize;

      // ------------------------------------------------------
      // HANDLE NO SIZE REDUCTION
      // ------------------------------------------------------

      if (savedBytes <= 0) {
        setCompressionResult({
          reduced: false,
          originalSize,
          optimizedSize,
          savedBytes: 0,
          reductionPercent: 0,
          pages: verifiedPages,
          quality,
        });

        return;
      }

      const reductionPercent = Number(
        ((savedBytes / originalSize) * 100).toFixed(2)
      );

      // ------------------------------------------------------
      // CREATE OUTPUT BLOB
      // ------------------------------------------------------

      const blob = new Blob([compressedBytes], {
        type: "application/pdf",
      });

      if (!blob.size) {
        throw new Error("The compressed PDF is empty.");
      }

      // ------------------------------------------------------
      // SAVE RESULT
      // ------------------------------------------------------

      setCompressionResult({
        reduced: true,
        originalSize,
        optimizedSize,
        savedBytes,
        reductionPercent,
        pages: verifiedPages,
        quality,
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
        reductionPercent,
        quality,
      });

    } catch (error) {
      console.error("PDF compression error:", error);

      const message =
        error?.message || "Unable to compress the selected PDF.";

      setProcessingError(message);
      onError?.(message);

    } finally {
      if (loadingTask) {
        try {
          await loadingTask.destroy();
        } catch {
          // Ignore worker cleanup errors.
        }
      }

      setIsProcessing(false);
    }
  };

  // ==========================================================
  // LOADING SCREEN
  // ==========================================================

  if (isProcessing) {
    return LoadingComponent ? (
      <LoadingComponent
        title="Compressing PDF"
        description="Rendering and compressing each PDF page according to your selected quality."
        step="Optimizing page images and rebuilding PDF..."
      />
    ) : (
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#111a2b] p-8 text-center">
        <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-blue-400" />

        <p className="mt-3 text-sm text-slate-300">
          Compressing your PDF...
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
            Reduce PDF size by controlling image quality and resolution.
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

      {/* QUALITY CONTROL */}

      <div className="mb-5 rounded-xl border border-slate-800 bg-[#0b1322] p-4">

        <div className="mb-4 flex items-center justify-between">

          <div>
            <p className="text-sm font-semibold text-slate-200">
              Compression quality
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Choose the balance between file size and clarity.
            </p>
          </div>

          <span className="rounded-lg bg-blue-500/10 px-3 py-1.5 text-sm font-semibold text-blue-300">
            {quality}%
          </span>

        </div>

        <input
          type="range"
          min="20"
          max="100"
          step="5"
          value={quality}
          onChange={(event) => {
            setQuality(Number(event.target.value));
            setCompressionResult(null);
            setProcessingError("");
          }}
          className="h-2 w-full cursor-pointer accent-blue-500"
        />

        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
          <span>Smaller file</span>
          <span>Better quality</span>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-800 bg-[#111a2b] px-3 py-3">

          <div>
            <p className="text-xs font-medium text-slate-300">
              {getQualityLabel()}
            </p>

            <p className="mt-1 text-[11px] text-slate-500">
              {quality <= 40
                ? "More compression, less image detail."
                : quality <= 75
                ? "Balanced compression and visual clarity."
                : "Less compression, more image detail."}
            </p>
          </div>

          <ShieldCheck className="h-5 w-5 text-blue-400" />

        </div>

      </div>

      {/* COMPRESSION INFORMATION */}

      <div className="mb-5 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">

        <div className="flex items-start gap-3">

          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />

          <div>

            <p className="text-sm font-medium text-blue-300">
              How compression works
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Each PDF page is rendered and converted into a JPEG image.
              The selected quality controls image resolution and JPEG
              compression before the pages are rebuilt into a PDF.
            </p>

          </div>

        </div>

      </div>

      {/* IMPORTANT LIMITATION */}

      <div className="mb-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

        <div className="flex items-start gap-3">

          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />

          <p className="text-xs leading-relaxed text-slate-400">
            This compression method rasterizes PDF pages. Text will
            no longer be selectable or searchable, and links, forms,
            annotations, and other interactive elements will not be
            retained. Original page appearance is converted into images.
          </p>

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

      {/* NO SIZE REDUCTION */}

      {compressionResult && !compressionResult.reduced && (
        <div className="mb-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

          <div className="flex items-start gap-3">

            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />

            <div className="min-w-0 flex-1">

              <p className="text-sm font-semibold text-amber-300">
                No size reduction achieved
              </p>

              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                The generated PDF is not smaller than the original.
                Try a lower quality setting to increase compression.
              </p>

              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-500">Original size</span>
                <span className="font-medium text-slate-300">
                  {formatBytes(compressionResult.originalSize)}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-500">Generated size</span>
                <span className="font-medium text-slate-300">
                  {formatBytes(compressionResult.optimizedSize)}
                </span>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* SUCCESSFUL COMPRESSION */}

      {compressionResult?.reduced && (
        <div className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">

          <div className="mb-4 flex items-center gap-2">

            <CheckCircle2 className="h-5 w-5 text-emerald-400" />

            <p className="text-sm font-semibold text-emerald-300">
              Compression completed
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
                Compressed size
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

          <p className="mt-3 text-[11px] text-slate-500">
            Quality setting used: {compressionResult.quality}%
          </p>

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
        Compress PDF
      </button>

    </section>
  );
}
