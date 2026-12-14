
"use client";

import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument, degrees } from "pdf-lib";

import {
  RotateCcw,
  RotateCw,
  FileText,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  RotateCw as RotateIcon,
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
  return `${baseName}-rotated.pdf`;
};

const normalizeRotation = (rotation) => {
  return ((rotation % 360) + 360) % 360;
};

// ============================================================
// PDF PAGE THUMBNAIL
// ============================================================

function RotatePageThumbnail({ pdf, pageNumber, rotation }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  const [isNearViewport, setIsNearViewport] = useState(false);
  const [status, setStatus] = useState("waiting");

  // ----------------------------------------------------------
  // OBSERVE PAGE VISIBILITY
  // ----------------------------------------------------------

  useEffect(() => {
    const element = wrapperRef.current;

    if (!element) return;

    if (typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsNearViewport(entry.isIntersecting);
      },
      {
        root: null,
        rootMargin: "400px 0px",
        threshold: 0.01,
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  // ----------------------------------------------------------
  // RENDER PAGE PREVIEW
  // ----------------------------------------------------------

  useEffect(() => {
    if (!isNearViewport) {
      setStatus("waiting");
      return;
    }

    let cancelled = false;
    let renderTask = null;

    const renderPage = async () => {
      setStatus("loading");

      try {
        const page = await pdf.getPage(pageNumber);

        if (cancelled) return;

        const canvas = canvasRef.current;

        if (!canvas) return;

        const pageRotation = normalizeRotation(
          page.rotate + rotation
        );

        const baseViewport = page.getViewport({
          scale: 1,
          rotation: pageRotation,
        });

        const scale = Math.min(
          260 / baseViewport.width,
          340 / baseViewport.height,
          0.55
        );

        const viewport = page.getViewport({
          scale,
          rotation: pageRotation,
        });

        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));

        const context = canvas.getContext("2d", {
          alpha: false,
        });

        if (!context) {
          throw new Error("Unable to create preview canvas.");
        }

        renderTask = page.render({
          canvasContext: context,
          viewport,
        });

        await renderTask.promise;

        if (!cancelled) {
          setStatus("ready");
        }

      } catch (error) {
        if (
          !cancelled &&
          error?.name !== "RenderingCancelledException"
        ) {
          console.error(
            `Unable to render page ${pageNumber}:`,
            error
          );

          setStatus("error");
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;

      if (renderTask) {
        renderTask.cancel();
      }

      const canvas = canvasRef.current;

      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, [pdf, pageNumber, rotation, isNearViewport]);

  return (
    <div
      ref={wrapperRef}
      className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-lg bg-white"
    >
      <canvas
        ref={canvasRef}
        aria-label={`Preview of PDF page ${pageNumber}`}
        className="block h-auto max-w-full"
      />

      {status !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100">
          {status === "error" ? (
            <span className="px-3 text-center text-xs text-red-500">
              Preview unavailable
            </span>
          ) : (
            <span className="text-xs text-slate-500">
              {status === "waiting"
                ? "Page preview"
                : "Rendering page..."}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================
// ROTATE PDF COMPONENT
// ============================================================

export default function RotatePdf({
  files = [],
  onComplete,
  onError,
  LoadingComponent,
}) {
  const [pdf, setPdf] = useState(null);
  const [totalPages, setTotalPages] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  const [loadError, setLoadError] = useState("");
  const [processingError, setProcessingError] = useState("");

  // Page number => additional rotation in degrees.
  // Example: { 1: 90, 3: 180 }
  const [rotations, setRotations] = useState({});

  const file = files[0];

  // ----------------------------------------------------------
  // LOAD PDF FOR PAGE PREVIEWS
  // ----------------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    let loadingTask = null;
    let loadedDocument = null;

    const loadPdf = async () => {
      setIsLoading(true);
      setLoadError("");
      setPdf(null);
      setTotalPages(0);
      setRotations({});
      setProcessingError("");

      try {
        if (!file) {
          throw new Error("Please select a PDF file.");
        }

        const fileBuffer = await file.arrayBuffer();

        if (cancelled) return;

        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(fileBuffer),
        });

        loadedDocument = await loadingTask.promise;

        if (cancelled) {
          await loadedDocument.destroy();
          return;
        }

        setPdf(loadedDocument);
        setTotalPages(loadedDocument.numPages);

      } catch (error) {
        if (!cancelled) {
          console.error("PDF loading error:", error);

          setLoadError(
            error?.message ||
              "Unable to load this PDF. It may be damaged or password-protected."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;

      if (loadingTask) {
        loadingTask.destroy();
      } else if (loadedDocument) {
        loadedDocument.destroy();
      }
    };
  }, [file]);

  // ----------------------------------------------------------
  // UPDATE INDIVIDUAL PAGE ROTATION
  // ----------------------------------------------------------

  const rotatePage = (pageNumber, direction) => {
    setRotations((previous) => {
      const currentRotation = previous[pageNumber] || 0;

      const nextRotation = normalizeRotation(
        currentRotation + direction
      );

      const updated = { ...previous };

      if (nextRotation === 0) {
        delete updated[pageNumber];
      } else {
        updated[pageNumber] = nextRotation;
      }

      return updated;
    });

    setProcessingError("");
  };

  // ----------------------------------------------------------
  // RESET INDIVIDUAL PAGE ROTATION
  // ----------------------------------------------------------

  const resetPageRotation = (pageNumber) => {
    setRotations((previous) => {
      const updated = { ...previous };
      delete updated[pageNumber];
      return updated;
    });

    setProcessingError("");
  };

  // ----------------------------------------------------------
  // RESET ALL ROTATIONS
  // ----------------------------------------------------------

  const resetAllRotations = () => {
    setRotations({});
    setProcessingError("");
  };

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
  // ROTATE AND SAVE PDF
  // ----------------------------------------------------------

  const handleRotatePdf = async () => {
    if (!file || !totalPages || isProcessing) return;

    const changedPages = Object.entries(rotations).filter(
      ([, rotation]) => rotation !== 0
    );

    if (changedPages.length === 0) {
      setProcessingError(
        "Please rotate at least one page before generating the PDF."
      );
      return;
    }

    setIsProcessing(true);
    setProcessingError("");

    try {
      await waitForBrowserPaint();

      const fileBuffer = await file.arrayBuffer();

      const pdfDocument = await PDFDocument.load(fileBuffer);

      const pdfPages = pdfDocument.getPages();

      // Apply rotation only to selected pages.
      Object.entries(rotations).forEach(
        ([pageNumber, rotation]) => {
          const index = Number(pageNumber) - 1;
          const page = pdfPages[index];

          if (!page || rotation === 0) return;

          const currentRotation = page.getRotation().angle;

          const finalRotation = normalizeRotation(
            currentRotation + rotation
          );

          page.setRotation(degrees(finalRotation));
        }
      );

      // Generate the updated PDF.
      const pdfBytes = await pdfDocument.save({
        useObjectStreams: false,
      });

      // Verify generated PDF.
      const verificationPdf = await PDFDocument.load(pdfBytes);

      if (verificationPdf.getPageCount() !== totalPages) {
        throw new Error(
          "The generated PDF failed page-count verification."
        );
      }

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

      onComplete?.({
        blob,
        filename: getOutputFilename(file.name),
        size: blob.size,
        pages: totalPages,
      });

    } catch (error) {
      console.error("PDF rotation error:", error);

      const message =
        error?.message || "Unable to rotate the selected PDF pages.";

      setProcessingError(message);
      onError?.(message);

    } finally {
      setIsProcessing(false);
    }
  };

  // ==========================================================
  // LOADING SCREEN
  // ==========================================================

  if (isLoading || isProcessing) {
    const isRotating = isProcessing;

    return LoadingComponent ? (
      <LoadingComponent
        title={
          isRotating
            ? "Applying Page Rotations"
            : "Preparing PDF Pages"
        }
        description={
          isRotating
            ? "Applying your individual page rotation settings and generating the updated PDF."
            : "Reading your document and preparing individual page previews."
        }
        step={
          isRotating
            ? "Updating PDF page orientations..."
            : "Loading PDF document..."
        }
      />
    ) : (
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#111a2b] p-8 text-center">
        <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-blue-400" />

        <p className="mt-3 text-sm text-slate-300">
          {isRotating
            ? "Applying page rotations..."
            : "Loading PDF document..."}
        </p>
      </div>
    );
  }

  // ==========================================================
  // PDF LOADING ERROR
  // ==========================================================

  if (loadError) {
    return (
      <div className="mt-8 rounded-2xl border border-red-500/20 bg-red-500/5 p-6">

        <div className="flex items-start gap-3">

          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />

          <div>
            <h3 className="font-semibold text-red-300">
              Unable to Open PDF
            </h3>

            <p className="mt-2 break-words text-sm text-slate-400">
              {loadError}
            </p>
          </div>

        </div>
      </div>
    );
  }

  // ==========================================================
  // MAIN INTERFACE
  // ==========================================================

  const changedPageCount = Object.values(rotations).filter(
    (rotation) => rotation !== 0
  ).length;

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#111a2b] p-5 sm:p-6">

      {/* HEADER */}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10">
            <RotateIcon className="h-5 w-5 text-blue-400" />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-white">
              Rotate Individual PDF Pages
            </h2>

            <p className="mt-1 text-xs text-slate-400">
              Choose the orientation of each page separately.
            </p>
          </div>

        </div>

        <span className="rounded-lg bg-blue-500/10 px-3 py-2 text-xs font-medium text-blue-300">
          {totalPages} {totalPages === 1 ? "Page" : "Pages"}
        </span>

      </div>

      {/* DOCUMENT INFORMATION */}

      <div className="mb-5 flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0b1322] p-4">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-500/10">
          <FileText className="h-5 w-5 text-red-400" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-200">
            {file?.name}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {formatBytes(file?.size || 0)}
            {" · "}
            {totalPages} pages
          </p>
        </div>

      </div>

      {/* ROTATION INSTRUCTIONS */}

      <div className="mb-6 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">

        <div className="flex items-start gap-3">

          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />

          <div>
            <p className="text-sm font-medium text-blue-300">
              Individual page controls
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Use the left or right rotation buttons on each page.
              Only pages you rotate will be modified. All other pages
              will retain their original orientation.
            </p>
          </div>

        </div>

      </div>

      {/* PAGE COUNT AND RESET */}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

        <div>
          <p className="text-sm font-medium text-white">
            Page Preview
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {changedPageCount} of {totalPages} pages modified
          </p>
        </div>

        <button
          type="button"
          onClick={resetAllRotations}
          disabled={changedPageCount === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-blue-500 hover:text-blue-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All
        </button>

      </div>

      {/* PAGE GALLERY */}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">

        {Array.from(
          { length: totalPages },
          (_, index) => index + 1
        ).map((pageNumber) => {

          const rotation = rotations[pageNumber] || 0;

          return (
            <article
              key={pageNumber}
              className="min-w-0 overflow-hidden rounded-xl border border-slate-800 bg-[#0b1322] p-2"
            >

              {/* PAGE NUMBER */}

              <div className="mb-2 flex items-center justify-between gap-2 px-1">

                <span className="text-xs font-semibold text-slate-200">
                  Page {pageNumber}
                </span>

                {rotation !== 0 && (
                  <span className="rounded-md bg-blue-500/10 px-2 py-1 text-[10px] font-medium text-blue-300">
                    {rotation}°
                  </span>
                )}

              </div>

              {/* THUMBNAIL */}

              <RotatePageThumbnail
                pdf={pdf}
                pageNumber={pageNumber}
                rotation={rotation}
              />

              {/* ROTATION CONTROLS */}

              <div className="mt-3 flex items-center justify-between gap-2">

                <button
                  type="button"
                  onClick={() => rotatePage(pageNumber, -90)}
                  aria-label={`Rotate page ${pageNumber} left`}
                  title="Rotate left 90 degrees"
                  className="flex h-10 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#111a2b] text-slate-300 transition-colors hover:border-blue-500 hover:bg-blue-500/10 hover:text-blue-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span className="text-[10px]">Left</span>
                </button>

                <button
                  type="button"
                  onClick={() => rotatePage(pageNumber, 90)}
                  aria-label={`Rotate page ${pageNumber} right`}
                  title="Rotate right 90 degrees"
                  className="flex h-10 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#111a2b] text-slate-300 transition-colors hover:border-blue-500 hover:bg-blue-500/10 hover:text-blue-300"
                >
                  <RotateCw className="h-4 w-4" />
                  <span className="text-[10px]">Right</span>
                </button>

              </div>

              {/* INDIVIDUAL RESET */}

              {rotation !== 0 && (
                <button
                  type="button"
                  onClick={() => resetPageRotation(pageNumber)}
                  className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg py-2 text-[10px] font-medium text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset this page
                </button>
              )}

            </article>
          );
        })}

      </div>

      {/* PROCESSING ERROR */}

      {processingError && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4">

          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />

          <p className="break-words text-sm text-red-300">
            {processingError}
          </p>

        </div>
      )}

      {/* ROTATION SUMMARY */}

      <div className="mt-6 rounded-xl border border-slate-800 bg-[#0b1322] p-4">

        <div className="flex items-center justify-between gap-3">

          <div>
            <p className="text-sm font-medium text-slate-200">
              Rotation Summary
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {changedPageCount === 0
                ? "No page rotations selected."
                : `${changedPageCount} ${changedPageCount === 1 ? "page" : "pages"} will be rotated.`}
            </p>
          </div>

          <CheckCircle2
            className={`h-5 w-5 ${
              changedPageCount > 0
                ? "text-emerald-400"
                : "text-slate-600"
            }`}
          />

        </div>

      </div>

      {/* GENERATE PDF */}

      <button
        type="button"
        onClick={handleRotatePdf}
        disabled={changedPageCount === 0 || isProcessing}
        className="
          mt-5 flex w-full items-center justify-center gap-2
          rounded-xl bg-blue-600 px-5 py-3.5
          text-sm font-semibold text-white
          transition-colors hover:bg-blue-500
          disabled:cursor-not-allowed disabled:opacity-40
        "
      >
        <RotateCw className="h-5 w-5" />
        Apply Rotations & Generate PDF
      </button>

      <p className="mt-4 text-center text-xs leading-relaxed text-slate-500">
        Your PDF is processed locally in your browser. The original
        file remains unchanged.
      </p>

    </section>
  );
}
