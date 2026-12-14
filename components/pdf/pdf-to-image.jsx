
"use client";

import { useEffect, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";

import {
  FileImage,
  Image as ImageIcon,
  Download,
  LoaderCircle,
  Settings2,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
} from "lucide-react";

// ----------------------------------------------------------
// PDF.JS WORKER
// ----------------------------------------------------------

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// ----------------------------------------------------------
// AUTOMATIC IMAGE SETTINGS
// ----------------------------------------------------------

const BASE_RENDER_SCALE = 2;
const MAX_RENDER_DIMENSION = 3000;
const MAX_CANVAS_PIXELS = 12_000_000;
const JPG_QUALITY = 0.85;

// ----------------------------------------------------------
// HELPERS
// ----------------------------------------------------------

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Unable to generate image."));
        }
      },
      mimeType,
      quality
    );
  });
}

function formatFileSize(bytes) {
  if (!bytes) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB"];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));

  return (
    (bytes / Math.pow(1024, index)).toFixed(2) +
    " " +
    units[index]
  );
}

function getSafeFilename(filename) {
  return filename
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-");
}

// ----------------------------------------------------------
// AUTOMATIC PAGE RESOLUTION
// ----------------------------------------------------------

function getAutomaticRenderScale(page) {
  const baseViewport = page.getViewport({ scale: 1 });

  const longestEdge = Math.max(
    baseViewport.width,
    baseViewport.height
  );

  const basePixelCount =
    baseViewport.width * baseViewport.height;

  const dimensionLimit =
    MAX_RENDER_DIMENSION / longestEdge;

  const pixelLimit =
    Math.sqrt(MAX_CANVAS_PIXELS / basePixelCount);

  return Math.min(
    BASE_RENDER_SCALE,
    dimensionLimit,
    pixelLimit
  );
}

// ----------------------------------------------------------
// PDF TO IMAGE COMPONENT
// ----------------------------------------------------------

export default function PdfToImage({
  files = [],
  options,
  onComplete,
  onError,
  LoadingComponent,
}) {
  // User-facing setting: output format only
  const [format, setFormat] = useState("jpg");

  // Conversion state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  // Converted images
  const [results, setResults] = useState([]);
  const [convertedPages, setConvertedPages] = useState(0);

  // Download state
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const selectedFile = files[0];
  const hasFile = files.length > 0;

  // --------------------------------------------------------
  // RELEASE IMAGE URLS
  // --------------------------------------------------------

  useEffect(() => {
    return () => {
      results.forEach((item) => {
        URL.revokeObjectURL(item.url);
      });
    };
  }, [results]);

  // --------------------------------------------------------
  // CONVERT PDF PAGES INTO IMAGES
  // --------------------------------------------------------

  const handleConvert = async () => {
    if (isProcessing) return;

    if (!selectedFile) {
      setError("Please select a PDF file first.");
      return;
    }

    if (files.length !== 1) {
      setError("Please select only one PDF file.");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setError("");
    setStatus("Loading PDF...");

    setResults([]);
    setConvertedPages(0);

    let pdfDocument = null;
    const generatedImages = [];

    try {
      // Read selected PDF
      const arrayBuffer = await selectedFile.arrayBuffer();

      pdfDocument = await pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
      }).promise;

      const totalPages = pdfDocument.numPages;

      if (!totalPages) {
        throw new Error("This PDF does not contain any pages.");
      }

      // Output format
      const mimeType =
        format === "png" ? "image/png" : "image/jpeg";

      const extension =
        format === "png" ? "png" : "jpg";

      // Internal JPG quality
      const imageQuality = JPG_QUALITY;

      const baseFilename = getSafeFilename(
        selectedFile.name || "converted-pdf"
      );

      // ----------------------------------------------------
      // PROCESS EACH PAGE
      // ----------------------------------------------------

      for (
        let pageNumber = 1;
        pageNumber <= totalPages;
        pageNumber++
      ) {
        setStatus(
          `Converting page ${pageNumber} of ${totalPages}...`
        );

        const page = await pdfDocument.getPage(pageNumber);

        const canvas = document.createElement("canvas");

        try {
          // Automatically determine suitable resolution
          const renderScale =
            getAutomaticRenderScale(page);

          const viewport = page.getViewport({
            scale: renderScale,
          });

          const context = canvas.getContext("2d", {
            alpha: false,
          });

          if (!context) {
            throw new Error("Unable to create canvas context.");
          }

          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);

          // White background
          context.fillStyle = "#ffffff";
          context.fillRect(
            0,
            0,
            canvas.width,
            canvas.height
          );

          // Render PDF page
          await page.render({
            canvasContext: context,
            viewport,
            background: "#ffffff",
          }).promise;

          // Generate image
          const imageBlob = await canvasToBlob(
            canvas,
            mimeType,
            format === "jpg" ? imageQuality : undefined
          );

          const pageFilename =
            `${baseFilename}-page-${String(pageNumber).padStart(3, "0")}.${extension}`;

          generatedImages.push({
            pageNumber,
            filename: pageFilename,
            blob: imageBlob,
            size: imageBlob.size,
          });
        } finally {
          // Release page and canvas resources
          page.cleanup();

          canvas.width = 0;
          canvas.height = 0;
        }

        setProgress(
          Math.round((pageNumber / totalPages) * 100)
        );
      }

      // ----------------------------------------------------
      // CREATE IMAGE PREVIEWS
      // ----------------------------------------------------

      const completedResults = generatedImages.map((item) => ({
        ...item,
        url: URL.createObjectURL(item.blob),
      }));

      setResults(completedResults);
      setConvertedPages(totalPages);
      setStatus("Conversion completed.");
    } catch (err) {
      console.error("PDF to Image conversion error:", err);

      const message =
        err?.message ||
        "Something went wrong while converting the PDF.";

      setError(message);
      setStatus("");

      onError?.(message);
    } finally {
      if (pdfDocument) {
        try {
          await pdfDocument.destroy();
        } catch (destroyError) {
          console.warn("PDF cleanup warning:", destroyError);
        }
      }

      setIsProcessing(false);
    }
  };

  // --------------------------------------------------------
  // DOWNLOAD INDIVIDUAL IMAGE
  // --------------------------------------------------------

  const downloadImage = (item) => {
    const link = document.createElement("a");

    link.href = item.url;
    link.download = item.filename;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // --------------------------------------------------------
  // DOWNLOAD ALL IMAGES
  // --------------------------------------------------------

  const downloadAllImages = async () => {
    if (!results.length || isDownloadingAll) return;

    setIsDownloadingAll(true);
    setDownloadProgress(0);
    setError("");

    try {
      // ----------------------------------------------------
      // MODERN CHROME / EDGE: SAVE TO SELECTED FOLDER
      // ----------------------------------------------------

      if (typeof window.showDirectoryPicker === "function") {
        const directoryHandle =
          await window.showDirectoryPicker({
            mode: "readwrite",
          });

        for (let i = 0; i < results.length; i++) {
          const item = results[i];

          const fileHandle =
            await directoryHandle.getFileHandle(
              item.filename,
              { create: true }
            );

          const writable =
            await fileHandle.createWritable();

          await writable.write(item.blob);
          await writable.close();

          setDownloadProgress(
            Math.round(((i + 1) / results.length) * 100)
          );
        }

        setStatus(
          `${results.length} images saved successfully.`
        );
      } else {
        // --------------------------------------------------
        // FALLBACK: STAGGERED INDIVIDUAL DOWNLOADS
        // --------------------------------------------------

        for (let i = 0; i < results.length; i++) {
          const item = results[i];

          const link = document.createElement("a");

          link.href = item.url;
          link.download = item.filename;

          document.body.appendChild(link);
          link.click();
          link.remove();

          setDownloadProgress(
            Math.round(((i + 1) / results.length) * 100)
          );

          await new Promise((resolve) =>
            setTimeout(resolve, 500)
          );
        }

        setStatus("Download requests completed.");
      }
    } catch (err) {
      if (err.name === "AbortError") {
        setStatus("Folder selection cancelled.");
      } else {
        console.error("Download all error:", err);

        const message =
          err?.message || "Unable to download all images.";

        setError(message);
        onError?.(message);
      }
    } finally {
      setIsDownloadingAll(false);
    }
  };

  // --------------------------------------------------------
  // TOTAL IMAGE SIZE
  // --------------------------------------------------------

  const totalSize = results.reduce(
    (total, item) => total + item.size,
    0
  );

  // --------------------------------------------------------
  // CENTRALIZED CONVERSION LOADING COMPONENT
  // --------------------------------------------------------

  if (isProcessing && LoadingComponent) {
    return (
      <LoadingComponent
        title="Converting PDF to Images"
        description="Your PDF pages are being rendered and converted into individual image files."
        progress={progress}
        step={status}
      />
    );
  }

  // --------------------------------------------------------
  // UI
  // --------------------------------------------------------

  return (
    <div className="space-y-5">

      {/* CONVERSION SETTINGS */}

      <div className="rounded-2xl border border-slate-800 bg-[#111a2b] p-4 sm:p-5">

        <div className="mb-5 flex items-center gap-2">
          <Settings2 className="h-5 w-5 text-blue-400" />

          <h3 className="text-base font-semibold text-white">
            Image Conversion Settings
          </h3>
        </div>

        {/* OUTPUT FORMAT ONLY */}

        <div className="max-w-md">
          <label className="mb-2 block text-sm font-medium text-slate-300">
            Output Image Format
          </label>

          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            disabled={isProcessing}
            className="w-full rounded-xl border border-slate-700 bg-[#0b1220] px-3 py-3 text-sm text-white outline-none transition focus:border-blue-500 disabled:opacity-50"
          >
            <option value="jpg">JPG</option>
            <option value="png">PNG</option>
          </select>

          <p className="mt-2 text-xs text-slate-500">
            Resolution and image quality are automatically
            optimized for a practical balance between clarity,
            file size, and browser memory.
          </p>
        </div>

      </div>

      {/* SELECTED PDF */}

      <div className="rounded-2xl border border-slate-800 bg-[#111a2b] p-4 sm:p-5">

        <div className="flex items-center gap-3">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/10">
            <FileImage className="h-6 w-6 text-blue-400" />
          </div>

          <div className="min-w-0 flex-1">

            <h3 className="truncate text-sm font-semibold text-white">
              {hasFile ? selectedFile.name : "No PDF selected"}
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              {hasFile
                ? formatFileSize(selectedFile.size)
                : "Select a PDF file to begin conversion."}
            </p>

          </div>

          {hasFile && (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-green-400" />
          )}

        </div>

        {files.length > 1 && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

            <p>
              This tool converts one PDF at a time.
              Please select only one PDF file.
            </p>
          </div>
        )}

      </div>

      {/* ERROR */}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* CONVERT BUTTON */}

      <button
        type="button"
        onClick={handleConvert}
        disabled={!hasFile || isProcessing || files.length !== 1}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
      >

        <ImageIcon className="h-5 w-5" />
        Convert PDF to Images

      </button>

      {/* CONVERSION COMPLETE */}

      {results.length > 0 && !isProcessing && (
        <div className="space-y-4">

          {/* SUCCESS SUMMARY */}

          <div className="flex flex-col gap-3 rounded-xl border border-green-500/20 bg-green-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">

            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-green-400">
                <CheckCircle2 className="h-5 w-5" />
                Conversion completed
              </div>

              <p className="mt-1 text-xs text-slate-400">
                {convertedPages} images generated · {formatFileSize(totalSize)}
              </p>
            </div>

            {/* DOWNLOAD ALL */}

            <button
              type="button"
              onClick={downloadAllImages}
              disabled={isDownloadingAll || !results.length}
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-50"
            >

              {isDownloadingAll ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Saving... {downloadProgress}%
                </>
              ) : (
                <>
                  <FolderOpen className="h-4 w-4" />
                  Download All Images
                </>
              )}

            </button>

          </div>

          {/* DOWNLOAD PROGRESS */}

          {isDownloadingAll && (
            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">

              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-blue-300">
                  Saving images...
                </span>

                <span className="font-semibold text-blue-300">
                  {downloadProgress}%
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${downloadProgress}%` }}
                />
              </div>

            </div>
          )}

          {/* STATUS */}

          {status && !isProcessing && (
            <p className="text-xs text-green-400">
              {status}
            </p>
          )}

          {/* IMAGE GALLERY */}

          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">
              Converted Pages
            </h3>

            <span className="text-xs text-slate-400">
              {results.length} images
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

            {results.map((item) => (
              <div
                key={item.pageNumber}
                className="overflow-hidden rounded-xl border border-slate-800 bg-[#111a2b]"
              >

                {/* IMAGE PREVIEW */}

                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden bg-[#0b1220] p-3">

                  <img
                    src={item.url}
                    alt={`Converted PDF page ${item.pageNumber}`}
                    className="max-h-full max-w-full object-contain shadow-lg"
                  />

                </div>

                {/* IMAGE DETAILS */}

                <div className="space-y-3 p-3">

                  <div className="flex items-center justify-between gap-2">

                    <p className="truncate text-sm font-medium text-white">
                      Page {item.pageNumber}
                    </p>

                    <span className="shrink-0 text-xs text-slate-500">
                      {formatFileSize(item.size)}
                    </span>

                  </div>

                  {/* INDIVIDUAL DOWNLOAD */}

                  <button
                    type="button"
                    onClick={() => downloadImage(item)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2.5 text-sm font-medium text-slate-200 transition hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-300"
                  >
                    <Download className="h-4 w-4" />
                    Download Image
                  </button>

                </div>

              </div>
            ))}

          </div>

        </div>
      )}

    </div>
  );
}
