"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";
import {
  FileText, Image as ImageIcon, Upload, X, Download, Loader2,
  Combine, Scissors, RotateCw, Minimize2, GripVertical, ArrowUp,
  ArrowDown, RefreshCw, CheckCircle2, AlertCircle, ChevronLeft,
  ChevronRight, ZoomIn, ZoomOut, Maximize2, Minimize, Eye,
  FileCheck, ShieldCheck, FilePlus2, Images
} from "lucide-react";
import TypingGradientText from "./TypingGradientText";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_TOTAL_SIZE = 20 * 1024 * 1024;
const MAX_RENDER_PAGES = 50;
const THUMBNAIL_LIMIT = 60;
const ACCEPTED_IMAGES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

const TOOLS = [
  { id: "images", name: "Images to PDF", icon: ImageIcon, hint: "Create a PDF from images" },
  { id: "pdf-to-image", name: "PDF to Image", icon: Images, hint: "Export pages as JPG or PNG" },
  { id: "merge", name: "Merge PDF", icon: Combine, hint: "Combine PDFs and images" },
  { id: "split", name: "Split / Extract", icon: Scissors, hint: "Extract selected pages" },
  { id: "reorder", name: "Reorder PDF", icon: GripVertical, hint: "Set a new page sequence" },
  { id: "rotate", name: "Rotate PDF", icon: RotateCw, hint: "Rotate every page" },
  { id: "compress", name: "Compress PDF", icon: Minimize2, hint: "Reduce size by rasterizing pages" },
];

const SINGLE_PDF_TOOLS = ["pdf-to-image", "split", "reorder", "rotate", "compress"];

function formatSize(bytes = 0) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function isPdf(file) {
  return file?.type === "application/pdf" || /\.pdf$/i.test(file?.name || "");
}

function isImage(file) {
  return ACCEPTED_IMAGES.includes(file?.type) || /\.(jpe?g|png|webp|avif)$/i.test(file?.name || "");
}

function safeBaseName(name = "document") {
  return name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 100) || "document";
}

function parsePageList(value, pageCount, { allowEmpty = false } = {}) {
  const input = value.trim();

  if (!input && allowEmpty) {
    return Array.from({ length: pageCount }, (_, i) => i);
  }

  if (!input) throw new Error("Enter at least one page number or range.");

  const result = [];
  const seen = new Set();

  for (const partRaw of input.split(",")) {
    const part = partRaw.trim();

    if (!part) throw new Error("Check the page list. Empty items are not allowed.");

    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error(`Invalid page entry: ${part}`);

    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;

    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      throw new Error(`Page numbers must be between 1 and ${pageCount}.`);
    }

    if (end < start) throw new Error(`Invalid descending range: ${part}`);

    for (let n = start; n <= end; n += 1) {
      if (!seen.has(n)) {
        seen.add(n);
        result.push(n - 1);
      }
    }
  }

  return result;
}

function parseCompleteOrder(value, pageCount) {
  const pages = parsePageList(value, pageCount);

  if (pages.length !== pageCount || new Set(pages).size !== pageCount) {
    throw new Error(`Enter every page exactly once, from 1 to ${pageCount}. Example: 3,1,2,4.`);
  }

  return pages;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => blob
        ? resolve(blob)
        : reject(new Error("Your browser could not encode this image.")),
      type,
      quality
    );
  });
}

async function imageFileToBytes(file) {
  let bitmap;

  try {
    bitmap = await createImageBitmap(file);

    if (
      bitmap.width > 8000 ||
      bitmap.height > 8000 ||
      bitmap.width * bitmap.height > 40_000_000
    ) {
      throw new Error(
        `${file.name} exceeds the image processing dimensions (maximum 8000 px per side and 40 megapixels).`
      );
    }

    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const context = canvas.getContext("2d", { alpha: true });

    if (!context) throw new Error("Canvas is not available in this browser.");

    context.drawImage(bitmap, 0, 0);

    const isJpeg = file.type === "image/jpeg";
    const blob = await canvasToBlob(
      canvas,
      isJpeg ? "image/jpeg" : "image/png",
      0.92
    );

    const bytes = new Uint8Array(await blob.arrayBuffer());

    return {
      bytes,
      type: isJpeg ? "jpg" : "png",
      width: bitmap.width,
      height: bitmap.height
    };
  } finally {
    bitmap?.close?.();
  }
}

async function loadPdf(file) {
  try {
    return await PDFDocument.load(await file.arrayBuffer());
  } catch (error) {
    if (/encrypt|password/i.test(error?.message || "")) {
      throw new Error("This PDF may be password-protected. Remove its password before processing.");
    }

    throw new Error("Could not read this PDF. It may be damaged, encrypted or unsupported.");
  }
}

async function makePdfFromImages(items, onProgress) {
  const output = await PDFDocument.create();

  for (let i = 0; i < items.length; i += 1) {
    const file = items[i].file;
    const image = await imageFileToBytes(file);

    const embedded = image.type === "jpg"
      ? await output.embedJpg(image.bytes)
      : await output.embedPng(image.bytes);

    const page = output.addPage([image.width, image.height]);

    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: image.width,
      height: image.height
    });

    onProgress?.(
      Math.round(((i + 1) / items.length) * 100),
      `Adding image ${i + 1} of ${items.length}`
    );
  }

  return output.save();
}

async function mergeDocuments(items, onProgress) {
  const output = await PDFDocument.create();
  let completed = 0;

  for (const item of items) {
    if (isPdf(item.file)) {
      const source = await loadPdf(item.file);
      const copied = await output.copyPages(source, source.getPageIndices());

      copied.forEach(page => output.addPage(page));
    } else {
      const image = await imageFileToBytes(item.file);

      const embedded = image.type === "jpg"
        ? await output.embedJpg(image.bytes)
        : await output.embedPng(image.bytes);

      const page = output.addPage([image.width, image.height]);

      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: image.width,
        height: image.height
      });
    }

    completed += 1;

    onProgress?.(
      Math.round((completed / items.length) * 100),
      `Adding ${item.file.name}`
    );
  }

  return output.save();
}

async function extractPages(file, pageRange, onProgress) {
  const source = await loadPdf(file);
  const selected = parsePageList(pageRange, source.getPageCount());
  const output = await PDFDocument.create();

  const copied = await output.copyPages(source, selected);

  copied.forEach((page, index) => {
    output.addPage(page);

    onProgress?.(
      Math.round(((index + 1) / copied.length) * 100),
      `Extracting page ${index + 1} of ${copied.length}`
    );
  });

  return output.save();
}

async function reorderPdf(file, pageOrder, onProgress) {
  const source = await loadPdf(file);
  const order = parseCompleteOrder(pageOrder, source.getPageCount());
  const output = await PDFDocument.create();

  const copied = await output.copyPages(source, order);

  copied.forEach((page, index) => {
    output.addPage(page);

    onProgress?.(
      Math.round(((index + 1) / copied.length) * 100),
      `Arranging page ${index + 1} of ${copied.length}`
    );
  });

  return output.save();
}

async function rotatePdf(file, rotation, onProgress) {
  const pdf = await loadPdf(file);
  const pages = pdf.getPages();

  pages.forEach((page, index) => {
    const current = page.getRotation().angle || 0;

    page.setRotation(degrees((current + Number(rotation)) % 360));

    onProgress?.(
      Math.round(((index + 1) / pages.length) * 100),
      `Rotating page ${index + 1} of ${pages.length}`
    );
  });

  return pdf.save();
}

async function renderPdfToImages(file, format, pageRange, onProgress) {
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjsLib.getDocument({ data });

  let pdf;

  try {
    pdf = await task.promise;

    const pages = parsePageList(pageRange, pdf.numPages, {
      allowEmpty: true
    });

    if (pages.length > MAX_RENDER_PAGES) {
      throw new Error(
        `PDF-to-image supports up to ${MAX_RENDER_PAGES} pages per conversion. Select a smaller page range.`
      );
    }

    const zip = new JSZip();
    const mime = format === "png" ? "image/png" : "image/jpeg";

    for (let i = 0; i < pages.length; i += 1) {
      const page = await pdf.getPage(pages[i] + 1);
      const baseViewport = page.getViewport({ scale: 1 });

      const safeScale = Math.min(
        1.6,
        8000 / baseViewport.width,
        8000 / baseViewport.height,
        Math.sqrt(40_000_000 / (baseViewport.width * baseViewport.height))
      );

      const viewport = page.getViewport({ scale: safeScale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const context = canvas.getContext("2d", { alpha: false });

      if (!context) throw new Error("Canvas is not available in this browser.");

      await page.render({ canvasContext: context, viewport }).promise;

      const blob = await canvasToBlob(
        canvas,
        mime,
        format === "jpg" ? 0.88 : undefined
      );

      const extension = format === "jpg" ? "jpg" : "png";

      zip.file(
        `page-${String(pages[i] + 1).padStart(3, "0")}.${extension}`,
        blob
      );

      canvas.width = 0;
      canvas.height = 0;

      page.cleanup();

      onProgress?.(
        Math.round(((i + 1) / pages.length) * 100),
        `Rendering page ${i + 1} of ${pages.length}`
      );
    }

    return await zip.generateAsync(
      {
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 4 }
      },
      metadata => {
        onProgress?.(Math.round(metadata.percent), "Packaging images into ZIP");
      }
    );
  } finally {
    await pdf?.destroy?.();

    if (!pdf) {
      await task.destroy().catch(() => {});
    }
  }
}

async function compressPdf(file, quality, onProgress) {
  const sourceData = new Uint8Array(await file.arrayBuffer());
  const task = pdfjsLib.getDocument({ data: sourceData });

  let source;

  try {
    source = await task.promise;

    if (source.numPages > MAX_RENDER_PAGES) {
      throw new Error(
        `Browser compression is limited to ${MAX_RENDER_PAGES} pages to protect device memory.`
      );
    }

    const settings = {
      high: { scale: 1.55, jpeg: 0.82 },
      medium: { scale: 1.25, jpeg: 0.68 },
      low: { scale: 1.0, jpeg: 0.52 }
    }[quality];

    const output = await PDFDocument.create();

    for (let i = 1; i <= source.numPages; i += 1) {
      const page = await source.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });

      const safeScale = Math.min(
        settings.scale,
        8000 / baseViewport.width,
        8000 / baseViewport.height,
        Math.sqrt(40_000_000 / (baseViewport.width * baseViewport.height))
      );

      const viewport = page.getViewport({ scale: safeScale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const context = canvas.getContext("2d", { alpha: false });

      if (!context) throw new Error("Canvas is not available in this browser.");

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: context, viewport }).promise;

      const blob = await canvasToBlob(
        canvas,
        "image/jpeg",
        settings.jpeg
      );

      const bytes = new Uint8Array(await blob.arrayBuffer());
      const embedded = await output.embedJpg(bytes);

      const outputPage = output.addPage([
        baseViewport.width,
        baseViewport.height
      ]);

      outputPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height
      });

      canvas.width = 0;
      canvas.height = 0;

      page.cleanup();

      onProgress?.(
        Math.round((i / source.numPages) * 100),
        `Compressing page ${i} of ${source.numPages}`
      );
    }

    const compressed = await output.save();

    if (compressed.byteLength >= file.size) {
      return {
        bytes: sourceData,
        reduced: false,
        originalSize: file.size,
        outputSize: file.size
      };
    }

    return {
      bytes: compressed,
      reduced: true,
      originalSize: file.size,
      outputSize: compressed.byteLength
    };
  } finally {
    await source?.destroy?.();

    if (!source) {
      await task.destroy().catch(() => {});
    }
  }
}

function PDFThumbnail({ pdf, pageNumber, active, onClick }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask;

    async function draw() {
      try {
        const page = await pdf.getPage(pageNumber);

        if (cancelled || !canvasRef.current) return;

        const viewport = page.getViewport({ scale: 0.18 });
        const canvas = canvasRef.current;

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        const context = canvas.getContext("2d", { alpha: false });

        renderTask = page.render({
          canvasContext: context,
          viewport
        });

        await renderTask.promise;
        page.cleanup();
      } catch (error) {
        if (error?.name !== "RenderingCancelledException") {
          console.warn("Thumbnail render failed", error);
        }
      }
    }

    draw();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdf, pageNumber]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-lg border p-1.5 transition ${
        active
          ? "border-blue-500 bg-blue-500/10"
          : "border-slate-800 bg-[#101827] hover:border-slate-600"
      }`}
      aria-label={`Go to page ${pageNumber}`}
    >
      <div className="flex min-h-20 items-center justify-center overflow-hidden rounded bg-white">
        <canvas
          ref={canvasRef}
          className="max-h-28 max-w-full object-contain"
        />
      </div>

      <span
        className={`mt-1 block text-center text-[10px] font-semibold ${
          active ? "text-blue-300" : "text-slate-500"
        }`}
      >
        {pageNumber}
      </span>
    </button>
  );
}

function PDFViewer({ file, title, variant = "original" }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const [pdf, setPdf] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1);
  const [fitWidth, setFitWidth] = useState(true);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let task;
    let documentRef;

    async function open() {
      setLoading(true);
      setError("");
      setPdf(null);
      setPageNumber(1);
      setNumPages(0);

      try {
        task = pdfjsLib.getDocument({
          data: new Uint8Array(await file.arrayBuffer())
        });

        documentRef = await task.promise;

        if (cancelled) {
          await documentRef.destroy();
          return;
        }

        setPdf(documentRef);
        setNumPages(documentRef.numPages);
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Unable to preview this PDF.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    open();

    return () => {
      cancelled = true;

      if (documentRef) {
        documentRef.destroy();
      } else {
        task?.destroy?.();
      }
    };
  }, [file]);

  useEffect(() => {
    if (!pdf || !canvasRef.current) return;

    let cancelled = false;
    let renderTask;

    async function render() {
      setRendering(true);

      try {
        const page = await pdf.getPage(pageNumber);

        if (cancelled) return;

        const hostWidth = containerRef.current?.clientWidth || 700;
        const base = page.getViewport({ scale: 1 });

        const fittedScale = fitWidth
          ? Math.min((hostWidth - 36) / base.width, 2.2)
          : scale;

        const viewport = page.getViewport({ scale: fittedScale });
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d", { alpha: false });

        const ratio = Math.min(window.devicePixelRatio || 1, 1.6);

        canvas.width = Math.ceil(viewport.width * ratio);
        canvas.height = Math.ceil(viewport.height * ratio);

        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        context.setTransform(ratio, 0, 0, ratio, 0, 0);

        renderTask = page.render({
          canvasContext: context,
          viewport
        });

        await renderTask.promise;
        page.cleanup();
      } catch (err) {
        if (!cancelled && err?.name !== "RenderingCancelledException") {
          setError("Unable to render this page.");
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    render();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdf, pageNumber, scale, fitWidth, fullscreen]);

  useEffect(() => {
    const onKey = event => {
      if (!fullscreen) return;

      if (event.key === "Escape") setFullscreen(false);

      if (event.key === "ArrowLeft") {
        setPageNumber(n => Math.max(1, n - 1));
      }

      if (event.key === "ArrowRight") {
        setPageNumber(n => Math.min(numPages, n + 1));
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen, numPages]);

  return (
    <div
      className={`min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-[#101827] ${
        fullscreen ? "fixed inset-0 z-[100] overflow-auto rounded-none" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-3 sm:p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`rounded-xl p-2 ${
              variant === "converted"
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-blue-500/10 text-blue-400"
            }`}
          >
            {variant === "converted"
              ? <FileCheck size={19} />
              : <FileText size={19} />}
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold">{title}</h3>
            <p className="text-xs text-slate-500">
              {loading
                ? "Opening document…"
                : error
                  ? "Preview unavailable"
                  : `${numPages} pages · ${formatSize(file.size)}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowThumbnails(v => !v)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"
            title="Toggle page thumbnails"
          >
            <Images size={17} />
          </button>

          <button
            type="button"
            onClick={() => {
              setFitWidth(false);
              setScale(s => Math.max(0.4, Number((s - 0.2).toFixed(1))));
            }}
            disabled={!pdf || (!fitWidth && scale <= 0.4)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
            title="Zoom out"
          >
            <ZoomOut size={17} />
          </button>

          <span className="min-w-12 text-center text-xs text-slate-400">
            {fitWidth ? "Fit" : `${Math.round(scale * 100)}%`}
          </span>

          <button
            type="button"
            onClick={() => {
              setFitWidth(false);
              setScale(s => Math.min(3, Number((s + 0.2).toFixed(1))));
            }}
            disabled={!pdf || (!fitWidth && scale >= 3)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
            title="Zoom in"
          >
            <ZoomIn size={17} />
          </button>

          <button
            type="button"
            onClick={() => setFitWidth(true)}
            disabled={!pdf}
            className="rounded-lg px-2 py-2 text-[10px] font-bold text-slate-400 hover:bg-slate-800"
          >
            FIT
          </button>

          <button
            type="button"
            onClick={() => setFullscreen(v => !v)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"
            title="Fullscreen"
          >
            {fullscreen
              ? <Minimize size={17} />
              : <Maximize2 size={17} />}
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex min-h-80 flex-col items-center justify-center gap-3">
          <Loader2 className="animate-spin text-blue-400" size={30} />
          <p className="text-sm text-slate-400">Preparing page preview…</p>
        </div>
      )}

      {error && !loading && (
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
          <AlertCircle size={30} className="text-red-400" />
          <p className="max-w-md text-sm text-red-300">{error}</p>
        </div>
      )}

      {pdf && !loading && !error && (
        <>
          <div
            className={`grid min-w-0 ${
              showThumbnails
                ? "grid-cols-[82px_minmax(0,1fr)] sm:grid-cols-[112px_minmax(0,1fr)]"
                : "grid-cols-1"
            }`}
          >
            {showThumbnails && (
              <aside className="max-h-[620px] space-y-2 overflow-y-auto border-r border-slate-800 bg-[#080d18] p-2">
                {Array.from(
                  { length: Math.min(numPages, THUMBNAIL_LIMIT) },
                  (_, i) => i + 1
                ).map(n => (
                  <PDFThumbnail
                    key={n}
                    pdf={pdf}
                    pageNumber={n}
                    active={pageNumber === n}
                    onClick={() => setPageNumber(n)}
                  />
                ))}

                {numPages > THUMBNAIL_LIMIT && (
                  <p className="px-1 py-2 text-center text-[10px] text-slate-500">
                    Showing first {THUMBNAIL_LIMIT} thumbnails. Use page navigation for the rest.
                  </p>
                )}
              </aside>
            )}

            <div
              ref={containerRef}
              className={`relative flex min-w-0 items-start justify-center overflow-auto bg-[#080d18] p-3 sm:p-6 ${
                fullscreen
                  ? "min-h-[calc(100vh-130px)]"
                  : "min-h-[430px] max-h-[680px]"
              }`}
            >
              {rendering && (
                <div className="absolute right-4 top-4 z-10 rounded-lg bg-slate-900/90 p-2">
                  <Loader2 size={17} className="animate-spin text-blue-400" />
                </div>
              )}

              <canvas
                ref={canvasRef}
                className="block max-w-none rounded bg-white shadow-2xl"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 p-3 sm:px-5">
            <button
              type="button"
              onClick={() => setPageNumber(n => Math.max(1, n - 1))}
              disabled={pageNumber <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-30"
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              Page
              <input
                type="number"
                min="1"
                max={numPages}
                value={pageNumber}
                onChange={e => {
                  const n = Number(e.target.value);
                  if (Number.isInteger(n) && n >= 1 && n <= numPages) {
                    setPageNumber(n);
                  }
                }}
                className="w-14 rounded-lg border border-slate-700 bg-[#080d18] px-2 py-1.5 text-center text-white outline-none focus:border-blue-500"
              />
              of {numPages}
            </div>

            <button
              type="button"
              onClick={() => setPageNumber(n => Math.min(numPages, n + 1))}
              disabled={pageNumber >= numPages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-30"
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ImageWorkspace({ files, onReorder, onRemove }) {
  const [urls, setUrls] = useState([]);
  const [dragged, setDragged] = useState(null);

  useEffect(() => {
    const next = files.map(item => ({
      id: item.id,
      url: URL.createObjectURL(item.file)
    }));

    setUrls(next);

    return () => next.forEach(item => URL.revokeObjectURL(item.url));
  }, [files]);

  const move = targetId => {
    const from = files.findIndex(item => item.id === dragged);
    const to = files.findIndex(item => item.id === targetId);

    if (from >= 0 && to >= 0 && from !== to) {
      onReorder(from, to);
    }

    setDragged(null);
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold">Image pages</h3>
          <p className="mt-1 text-xs text-slate-500">
            Drag images to arrange the PDF page order.
          </p>
        </div>

        <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-300">
          {files.length} pages
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {files.map((item, index) => (
          <div
            key={item.id}
            draggable
            onDragStart={() => setDragged(item.id)}
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              move(item.id);
            }}
            onDragEnd={() => setDragged(null)}
            className={`min-w-0 cursor-grab rounded-xl border bg-[#080d18] p-2 ${
              dragged === item.id ? "opacity-40" : "border-slate-800"
            }`}
          >
            <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-lg bg-white p-1 sm:h-40">
              {urls.find(u => u.id === item.id) && (
                <img
                  src={urls.find(u => u.id === item.id).url}
                  alt={`Image page ${index + 1}`}
                  draggable={false}
                  className="h-full w-full object-contain"
                />
              )}

              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className="absolute right-1 top-1 rounded-lg bg-black/75 p-1.5 text-white hover:bg-red-600"
                aria-label="Remove image"
              >
                <X size={14} />
              </button>

              <span className="absolute bottom-1 left-1 rounded bg-black/75 px-2 py-1 text-[10px] font-bold text-white">
                Page {index + 1}
              </span>
            </div>

            <p className="mt-2 truncate text-center text-xs text-slate-400">
              {item.file.name}
            </p>

            <div className="mt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onReorder(index, index - 1)}
                className="rounded-md border border-slate-700 p-1.5 text-slate-400 disabled:opacity-30"
              >
                <ArrowUp size={14} />
              </button>

              <GripVertical size={15} className="text-slate-600" />

              <button
                type="button"
                disabled={index === files.length - 1}
                onClick={() => onReorder(index, index + 1)}
                className="rounded-md border border-slate-700 p-1.5 text-slate-400 disabled:opacity-30"
              >
                <ArrowDown size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ImageFilePreview({ file }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const nextUrl = URL.createObjectURL(file);
    setUrl(nextUrl);

    return () => URL.revokeObjectURL(nextUrl);
  }, [file]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
      <p className="mb-3 truncate text-sm font-bold">{file.name}</p>

      {url ? (
        <img
          src={url}
          alt={file.name}
          className="mx-auto max-h-[480px] max-w-full rounded-lg bg-white object-contain"
        />
      ) : (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="animate-spin text-blue-400" />
        </div>
      )}
    </div>
  );
}

function ConvertedImages({ images }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold">Converted pages</h3>
          <p className="mt-1 text-xs text-slate-500">
            Preview or download each page.
          </p>
        </div>

        <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-400">
          {images.length} images
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {images.map(image => (
          <div
            key={image.filename}
            className="overflow-hidden rounded-xl border border-slate-800 bg-[#080d18]"
          >
            <div className="flex min-h-48 items-center justify-center bg-white p-2">
              <img
                src={image.url}
                alt={image.filename}
                className="max-h-72 max-w-full object-contain"
              />
            </div>

            <div className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">{image.filename}</p>
                <p className="mt-1 text-[10px] text-slate-500">
                  {formatSize(image.size)}
                </p>
              </div>

              <a
                href={image.url}
                download={image.filename}
                className="rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-500"
                title="Download image"
              >
                <Download size={16} />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PDFTool() {
  const inputRef = useRef(null);

  const [tool, setTool] = useState("images");
  const [files, setFiles] = useState([]);
  const [pageRange, setPageRange] = useState("");
  const [pageOrder, setPageOrder] = useState("");
  const [rotation, setRotation] = useState("90");
  const [quality, setQuality] = useState("medium");
  const [imageFormat, setImageFormat] = useState("jpg");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const selectedTool = useMemo(
    () => TOOLS.find(item => item.id === tool),
    [tool]
  );

  const needsSinglePdf = SINGLE_PDF_TOOLS.includes(tool);
  const totalSize = files.reduce((sum, item) => sum + item.file.size, 0);

  const overLimit =
    totalSize > MAX_TOTAL_SIZE ||
    files.some(item => item.file.size > MAX_FILE_SIZE);

  const clearResult = useCallback(() => {
    setResult(old => {
      if (old?.url) URL.revokeObjectURL(old.url);

      old?.images?.forEach(image => URL.revokeObjectURL(image.url));

      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);

      result?.images?.forEach(image => URL.revokeObjectURL(image.url));
    };
  }, [result]);

  const clearMessages = () => {
    setMessage("");
    setError("");
    clearResult();
  };

  function changeTool(id) {
    if (loading) return;

    setTool(id);
    setFiles([]);
    setPageRange("");
    setPageOrder("");
    setRotation("90");
    setQuality("medium");
    setImageFormat("jpg");
    setMessage("");
    setError("");
    clearResult();
    setProgress(0);
    setProgressText("");
  }

  function addFiles(fileList) {
    clearMessages();

    const incoming = Array.from(fileList || []);
    const accepted = [];
    const errors = [];

    let runningTotal = totalSize;

    for (const file of incoming) {
      if (!file.size) {
        errors.push(`${file.name} is empty.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name} exceeds the 20 MB per-file limit.`);
        continue;
      }

      const pdf = isPdf(file);
      const image = isImage(file);

      if (tool === "images" && !image) {
        errors.push(`${file.name}: choose JPG, PNG, WebP or AVIF images.`);
        continue;
      }

      if (needsSinglePdf && !pdf) {
        errors.push("This operation accepts one PDF file only.");
        continue;
      }

      if (tool === "merge" && !pdf && !image) {
        errors.push(`${file.name} is not a supported PDF or image.`);
        continue;
      }

      if (needsSinglePdf && (files.length || accepted.length)) {
        errors.push("Only one PDF can be selected for this operation.");
        continue;
      }

      const nextTotal = runningTotal + file.size;

      if (nextTotal > MAX_TOTAL_SIZE) {
        errors.push("Combined selected files cannot exceed 20 MB.");
        continue;
      }

      accepted.push({
        id: crypto.randomUUID(),
        file
      });

      runningTotal = nextTotal;
    }

    if (accepted.length) {
      setFiles(old => [...old, ...accepted]);
    }

    if (errors.length) {
      setError(errors.join(" "));
    }
  }

  function removeFile(id) {
    setFiles(old => old.filter(item => item.id !== id));
    clearMessages();
  }

  function reorderFiles(from, to) {
    setFiles(old => {
      if (
        from < 0 ||
        to < 0 ||
        from >= old.length ||
        to >= old.length ||
        from === to
      ) {
        return old;
      }

      const next = [...old];
      const [picked] = next.splice(from, 1);

      next.splice(to, 0, picked);

      return next;
    });

    clearMessages();
  }

  async function processFiles() {
    clearMessages();
    setProgress(0);
    setProgressText("");

    if (!files.length) {
      setError("Please select at least one file.");
      return;
    }

    if (overLimit) {
      setError("The per-file or combined 20 MB limit has been exceeded.");
      return;
    }

    if (tool === "merge" && files.length < 2) {
      setError("Select at least two files to merge.");
      return;
    }

    if (
      needsSinglePdf &&
      (files.length !== 1 || !isPdf(files[0].file))
    ) {
      setError("Select exactly one PDF file.");
      return;
    }

    if (tool === "images" && files.some(item => !isImage(item.file))) {
      setError("Images to PDF accepts supported image files only.");
      return;
    }

    if (
      tool === "merge" &&
      files.some(item => !isPdf(item.file) && !isImage(item.file))
    ) {
      setError("Merge accepts PDF, JPG, PNG, WebP and AVIF files.");
      return;
    }

    setLoading(true);

    const updateProgress = (value, label) => {
      setProgress(Math.max(0, Math.min(100, value)));
      setProgressText(label || "Processing in your browser…");
    };

    try {
      let blob;
      let filename;
      let compression = null;
      let kind = "pdf";

      if (tool === "images") {
        const bytes = await makePdfFromImages(files, updateProgress);

        blob = new Blob([bytes], { type: "application/pdf" });
        filename = "images-to-pdf.pdf";
      } else if (tool === "merge") {
        const bytes = await mergeDocuments(files, updateProgress);

        blob = new Blob([bytes], { type: "application/pdf" });
        filename = "merged-document.pdf";
      } else if (tool === "split") {
        const bytes = await extractPages(
          files[0].file,
          pageRange,
          updateProgress
        );

        blob = new Blob([bytes], { type: "application/pdf" });
        filename = `${safeBaseName(files[0].file.name)}-extracted.pdf`;
      } else if (tool === "reorder") {
        const bytes = await reorderPdf(
          files[0].file,
          pageOrder,
          updateProgress
        );

        blob = new Blob([bytes], { type: "application/pdf" });
        filename = `${safeBaseName(files[0].file.name)}-reordered.pdf`;
      } else if (tool === "rotate") {
        const bytes = await rotatePdf(
          files[0].file,
          rotation,
          updateProgress
        );

        blob = new Blob([bytes], { type: "application/pdf" });
        filename = `${safeBaseName(files[0].file.name)}-rotated.pdf`;
      } else if (tool === "pdf-to-image") {
        blob = await renderPdfToImages(
          files[0].file,
          imageFormat,
          pageRange,
          updateProgress
        );

        filename = `${safeBaseName(files[0].file.name)}-images.zip`;
        kind = "images";
      } else if (tool === "compress") {
        compression = await compressPdf(
          files[0].file,
          quality,
          updateProgress
        );

        blob = new Blob([compression.bytes], {
          type: "application/pdf"
        });

        filename = `${safeBaseName(files[0].file.name)}-compressed.pdf`;
      }

      if (!blob?.size) {
        throw new Error("The browser generated an empty output file.");
      }

      const url = URL.createObjectURL(blob);
      let images = [];

      if (kind === "images") {
        const zip = await JSZip.loadAsync(blob);

        const entries = Object.values(zip.files)
          .filter(entry => !entry.dir && /\.(jpg|jpeg|png)$/i.test(entry.name))
          .sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { numeric: true })
          );

        images = await Promise.all(
          entries.map(async entry => {
            const imageBlob = await entry.async("blob");

            return {
              filename: entry.name.split("/").pop(),
              blob: imageBlob,
              url: URL.createObjectURL(imageBlob),
              size: imageBlob.size
            };
          })
        );

        if (!images.length) {
          URL.revokeObjectURL(url);
          throw new Error("No images were generated from this PDF.");
        }
      }

      setResult({
        kind,
        blob,
        url,
        filename,
        size: blob.size,
        images,
        originalSize: compression?.originalSize || 0,
        reduced: compression?.reduced ?? false
      });

      setProgress(100);
      setProgressText("Finished");

      if (tool === "compress") {
        setMessage(
          compression.reduced
            ? `Compression complete. Saved ${formatSize(
                compression.originalSize - compression.outputSize
              )} (${(
                (compression.originalSize - compression.outputSize) /
                compression.originalSize *
                100
              ).toFixed(1)}%).`
            : "The rasterized version was not smaller. Your original PDF has been retained."
        );
      } else if (kind === "images") {
        setMessage(
          `Conversion complete. ${images.length} image pages are ready.`
        );
      } else {
        setMessage("Your PDF is ready. Preview it and download the result.");
      }
    } catch (err) {
      console.error("Browser PDF processing error:", err);

      setError(
        err?.message || "Something went wrong while processing this file."
      );
    } finally {
      setLoading(false);
    }
  }

  function downloadResult() {
    if (!result) return;

    const anchor = document.createElement("a");

    anchor.href = result.url;
    anchor.download = result.filename;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  function handleDrop(event) {
    event.preventDefault();

    if (!loading) {
      addFiles(event.dataTransfer.files);
    }
  }

  const accept =
    tool === "images"
      ? ".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif"
      : tool === "merge"
        ? ".pdf,.jpg,.jpeg,.png,.webp,.avif,application/pdf,image/jpeg,image/png,image/webp,image/avif"
        : ".pdf,application/pdf";

  return (
    <main className="min-h-screen bg-[#080d18] text-white">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <header className="mb-8 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-400">
            <FileText size={14} />
            DIGITOOL PDF UTILITIES
          </div>

          <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
            <TypingGradientText 
            texts={[
              'Convert PNG Images to PDF',
              'Split Pages from PDF as You Need',
              'Convert Images to PDF',
              'Convert PDF to Images',
              'Rotate Your PDF ',
              'Merge All PDF into One ',
              'Reorder PDF Pages Easily '
            ]}
            typingSpeed={80}
            deletingSpeed={100}
            />
                      </h1>

          <p className="mx-auto mt-4 max-w-3xl text-sm leading-6 text-slate-400 sm:text-base">
            Convert images and PDF pages, merge documents, extract, reorder,
            rotate and compress PDFs. Preview your files before downloading.
          </p>

          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-xs text-emerald-300">
            <ShieldCheck size={14} />
            Files are processed locally in your browser
          </div>
        </header>

        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Eye size={20} className="text-blue-400" />
                  <h2 className="text-lg font-bold">Preview Workspace</h2>
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  Inspect pages and confirm their order before processing.
                </p>
              </div>

              {files.length > 0 && (
                <span className="rounded-full border border-slate-700 bg-[#101827] px-3 py-1 text-xs font-bold text-slate-400">
                  {files.length} selected
                </span>
              )}
            </div>

            {files.length === 0 && (
              <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-[#101827] p-8 text-center">
                <div className="mb-4 rounded-2xl bg-blue-500/10 p-4 text-blue-400">
                  <FilePlus2 size={34} />
                </div>

                <h3 className="text-base font-bold">
                  Your preview will appear here
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  Choose a PDF or images using the upload panel. Your selected
                  files will appear here.
                </p>
              </div>
            )}

            {tool === "images" && files.length > 0 && (
              <ImageWorkspace
                files={files}
                onReorder={reorderFiles}
                onRemove={removeFile}
              />
            )}

            {files.length > 0 && tool !== "images" && (
              <div className="space-y-5">
                <div className="flex items-center gap-2 pt-2">
                  <FileText size={19} className="text-blue-400" />
                  <h2 className="text-lg font-bold">Original File Preview</h2>
                </div>

                {files.map(item => (
                  <div key={item.id} className="min-w-0">
                    {isPdf(item.file) ? (
                      <PDFViewer file={item.file} title={item.file.name} />
                    ) : (
                      <ImageFilePreview file={item.file} />
                    )}
                  </div>
                ))}
              </div>
            )}

            {files.length > 0 && (
              <div className="space-y-3 pt-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCheck size={19} className="text-emerald-400" />
                    <h3 className="text-sm font-bold text-emerald-400">
                      Converted Result
                    </h3>
                  </div>

                  {result && (
                    <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-400">
                      Ready
                    </span>
                  )}
                </div>

                {result ? (
                  result.kind === "images" ? (
                    <ConvertedImages images={result.images} />
                  ) : (
                    <PDFViewer
                      file={result.blob}
                      title={result.filename}
                      variant="converted"
                    />
                  )
                ) : (
                  <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-[#101827] p-6 text-center">
                    <FileCheck size={30} className="mb-3 text-slate-600" />

                    <h4 className="text-sm font-bold text-slate-300">
                      Your result will appear here
                    </h4>

                    <p className="mt-2 text-xs text-slate-500">
                      Run the selected operation to preview the output.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-5">
            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <div className="mb-3">
                <h2 className="text-sm font-bold">Choose PDF Tool</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Select the operation you want to perform.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {TOOLS.map(item => {
                  const Icon = item.icon;
                  const active = tool === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => changeTool(item.id)}
                      disabled={loading}
                      title={item.hint}
                      className={`flex min-h-[76px] flex-col items-start justify-center gap-2 rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-blue-500 bg-blue-500/10 text-blue-400"
                          : "border-slate-800 bg-[#0a1220] text-slate-400 hover:border-slate-600 hover:text-white"
                      } disabled:opacity-50`}
                    >
                      <Icon size={19} />
                      <span className="text-xs font-bold leading-4">
                        {item.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <div className="mb-3">
                <h3 className="text-sm font-bold">Upload Files</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Up to 20 MB per file and 20 MB combined.
                </p>
              </div>

              <input
                ref={inputRef}
                type="file"
                multiple={!needsSinglePdf}
                accept={accept}
                className="hidden"
                onChange={event => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />

              <div
                onDragOver={event => event.preventDefault()}
                onDrop={handleDrop}
                className="rounded-xl border-2 border-dashed border-slate-700 bg-[#0a1220] transition hover:border-blue-500 hover:bg-blue-500/5"
              >
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={loading}
                  className="flex min-h-36 w-full flex-col items-center justify-center p-4 text-center disabled:opacity-50"
                >
                  <div className="mb-3 rounded-xl bg-blue-500/10 p-3 text-blue-400">
                    <Upload size={24} />
                  </div>

                  <span className="text-sm font-bold">
                    Choose or drop files
                  </span>

                  <span className="mt-1 text-xs text-slate-500">
                    {tool === "images"
                      ? "JPG, PNG, WebP, AVIF"
                      : tool === "merge"
                        ? "PDF and supported images"
                        : "PDF files only"}
                  </span>
                </button>
              </div>

              {files.length > 0 && (
                <div className="mt-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">
                      Selected files ({files.length})
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setFiles([]);
                        clearMessages();
                      }}
                      disabled={loading}
                      className="text-xs text-slate-500 hover:text-red-400"
                    >
                      Clear all
                    </button>
                  </div>

                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {files.map((item, index) => (
                      <div
                        key={item.id}
                        className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-800 bg-[#0a1220] p-2"
                      >
                        {!needsSinglePdf && (
                          <GripVertical size={15} className="shrink-0 text-slate-600" />
                        )}

                        {isPdf(item.file) ? (
                          <FileText size={17} className="shrink-0 text-blue-400" />
                        ) : (
                          <ImageIcon size={17} className="shrink-0 text-purple-400" />
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold">
                            {item.file.name}
                          </p>

                          <p className="text-[10px] text-slate-500">
                            {formatSize(item.file.size)}
                          </p>
                        </div>

                        {!needsSinglePdf && (
                          <>
                            <button
                              type="button"
                              onClick={() => reorderFiles(index, index - 1)}
                              disabled={index === 0 || loading}
                              className="text-slate-500 hover:text-white disabled:opacity-20"
                              title="Move up"
                            >
                              <ArrowUp size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => reorderFiles(index, index + 1)}
                              disabled={index === files.length - 1 || loading}
                              className="text-slate-500 hover:text-white disabled:opacity-20"
                              title="Move down"
                            >
                              <ArrowDown size={14} />
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => removeFile(item.id)}
                          disabled={loading}
                          className="text-slate-500 hover:text-red-400"
                          title="Remove file"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-lg bg-[#0a1220] p-2">
                    <span className="text-xs text-slate-500">
                      Total selected size
                    </span>

                    <span
                      className={`text-xs font-bold ${
                        overLimit ? "text-red-400" : "text-slate-300"
                      }`}
                    >
                      {formatSize(totalSize)} / 20 MB
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <h3 className="mb-4 text-sm font-bold">Tool Settings</h3>

              {tool === "images" && (
                <div className="rounded-xl bg-[#0a1220] p-3">
                  <p className="text-xs font-bold text-slate-300">
                    Images to PDF
                  </p>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Drag images in the preview to set page order. Each image
                    becomes one PDF page.
                  </p>
                </div>
              )}

              {tool === "pdf-to-image" && (
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-300">
                    Output image format

                    <select
                      value={imageFormat}
                      onChange={e => setImageFormat(e.target.value)}
                      className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                    >
                      <option value="jpg">JPG (smaller files)</option>
                      <option value="png">PNG (lossless)</option>
                    </select>
                  </label>

                  <label className="block text-xs font-bold text-slate-300">
                    Pages to convert (optional)

                    <input
                      value={pageRange}
                      onChange={e => setPageRange(e.target.value)}
                      placeholder="Example: 1-3, 5"
                      className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                    />

                    <span className="mt-2 block text-xs font-normal leading-5 text-slate-500">
                      Leave empty for all pages. Maximum 50 pages per conversion.
                    </span>
                  </label>
                </div>
              )}

              {tool === "merge" && (
                <div className="rounded-xl bg-[#0a1220] p-3">
                  <p className="text-xs font-bold text-slate-300">
                    Merge documents
                  </p>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Add at least two PDFs or supported images. The selected-file
                    order determines output page order.
                  </p>
                </div>
              )}

              {tool === "split" && (
                <label className="block text-xs font-bold text-slate-300">
                  Pages to extract

                  <input
                    value={pageRange}
                    onChange={e => setPageRange(e.target.value)}
                    placeholder="Example: 1-3, 5, 8"
                    className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                  />

                  <span className="mt-2 block text-xs font-normal leading-5 text-slate-500">
                    Enter page numbers or ranges separated by commas.
                  </span>
                </label>
              )}

              {tool === "reorder" && (
                <label className="block text-xs font-bold text-slate-300">
                  New page sequence

                  <input
                    value={pageOrder}
                    onChange={e => setPageOrder(e.target.value)}
                    placeholder="Example: 3,1,2,4"
                    className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                  />

                  <span className="mt-2 block text-xs font-normal leading-5 text-slate-500">
                    Enter every page exactly once, in the desired order.
                  </span>
                </label>
              )}

              {tool === "rotate" && (
                <label className="block text-xs font-bold text-slate-300">
                  Rotation angle

                  <select
                    value={rotation}
                    onChange={e => setRotation(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                  >
                    <option value="90">90° clockwise</option>
                    <option value="180">180°</option>
                    <option value="270">270° clockwise</option>
                  </select>
                </label>
              )}

              {tool === "compress" && (
                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    Compression level

                    <select
                      value={quality}
                      onChange={e => setQuality(e.target.value)}
                      className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                    >
                      <option value="high">High quality</option>
                      <option value="medium">Balanced</option>
                      <option value="low">Smaller file</option>
                    </select>
                  </label>

                  <p className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-5 text-amber-300">
                    This mode rasterizes every page into a JPEG image.
                    Selectable text, links, forms, bookmarks, signatures and
                    accessibility structure will not be preserved. Limited to
                    50 pages. The original is retained if the output is larger.
                  </p>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs leading-5 text-red-300"
              >
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs leading-5 text-emerald-300"
              >
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <button
                type="button"
                onClick={processFiles}
                disabled={loading || !files.length || overLimit}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading
                  ? <Loader2 size={18} className="animate-spin" />
                  : <RefreshCw size={18} />}

                {loading
                  ? "Processing locally…"
                  : `Run ${selectedTool?.name || "PDF tool"}`}
              </button>

              {loading && (
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-slate-400">
                      {progressText || "Processing in your browser…"}
                    </span>

                    <span className="font-bold tabular-nums text-blue-300">
                      {progress}%
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {result && (
                <>
                  <div className="my-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 size={17} />
                      <span className="text-xs font-bold">Result ready</span>
                    </div>

                    <p className="mt-2 truncate text-xs font-semibold text-slate-300">
                      {result.filename}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Output size: {formatSize(result.size)}
                    </p>

                    {tool === "compress" && (
                      <>
                        <p className="mt-1 text-xs text-slate-500">
                          Original size: {formatSize(result.originalSize)}
                        </p>

                        {result.reduced ? (
                          <p className="mt-2 text-xs font-bold text-emerald-400">
                            Saved {formatSize(result.originalSize - result.size)} (
                            {(
                              (result.originalSize - result.size) /
                              result.originalSize *
                              100
                            ).toFixed(1)}
                            %)
                          </p>
                        ) : (
                          <p className="mt-2 text-xs text-amber-300">
                            Original retained because compression did not reduce size.
                          </p>
                        )}
                      </>
                    )}

                    {result.kind === "images" && (
                      <p className="mt-1 text-xs text-slate-500">
                        {result.images.length} converted images
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={downloadResult}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-500"
                  >
                    <Download size={18} />
                    Download {result.kind === "images" ? "ZIP" : "PDF"}
                  </button>
                </>
              )}

              <p className="mt-3 text-center text-[10px] leading-5 text-slate-500">
                20 MB combined file limit · Browser-based processing · No document upload
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}