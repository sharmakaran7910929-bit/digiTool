
"use client";

import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";

import {
  FileText,
  Image as ImageIcon,
  Upload,
  X,
  Download,
  Loader2,
  Combine,
  Scissors,
  RotateCw,
  Minimize2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize,
  Eye,
  FileCheck,
  RotateCcw
} from "lucide-react";
import TypingGradientText from "./TypingGradientText";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// Upload limits
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_SIZE = 10 * 1024 * 1024;
const COMPRESSION_LIMIT = 3 * 1024 * 1024;

const TOOLS = [
  { id: "images", name: "Images to PDF", icon: ImageIcon },
  { id: "pdf-to-image", name: "PDF to Image", icon: ImageIcon },
  { id: "merge", name: "Merge PDF", icon: Combine },
  { id: "split", name: "Split / Extract PDF", icon: Scissors },
  { id: "reorder", name: "Reorder PDF", icon: GripVertical },
  { id: "rotate", name: "Rotate PDF", icon: RotateCw },
  { id: "compress", name: "Compress PDF", icon: Minimize2 }
];

const ACCEPTED_IMAGES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif"
];

const SINGLE_PDF_TOOLS = [
  "pdf-to-image",
  "split",
  "reorder",
  "rotate",
  "compress"
];

function formatSize(bytes = 0) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function isPdfFile(file) {
  return (
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf")
  );
}

function isImageFile(file) {
  return (
    ACCEPTED_IMAGES.includes(file.type) ||
    /\.(jpg|jpeg|png|webp|avif)$/i.test(file.name)
  );
}

function getFilename(response, fallback) {
  const disposition =
    response.headers.get("Content-Disposition") || "";

  const match = disposition.match(
    /filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i
  );

  let filename = match?.[1] || fallback;

  try {
    filename = decodeURIComponent(filename);
  } catch {
    // Retain the original filename.
  }

  return filename;
}

// --------------------------------------------------
// PDF VIEWER
// --------------------------------------------------

function PDFViewer({ file, title, variant = "original" }) {
  const canvasRef = useRef(null);

  const [pdf, setPdf] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let loadingTask;

    async function loadPDF() {
      setLoading(true);
      setError("");
      setPdf(null);
      setPageNumber(1);
      setScale(1);
      setNumPages(0);

      try {
        const buffer = await file.arrayBuffer();

        if (cancelled) return;

        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer)
        });

        const document = await loadingTask.promise;

        if (cancelled) {
          await document.destroy();
          return;
        }

        setPdf(document);
        setNumPages(document.numPages);
      } catch (err) {
        if (!cancelled) {
          console.error("PDF loading error:", err);
          setError(
            err?.message ||
            "Unable to open this PDF. The file may be damaged or unsupported."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPDF();

    return () => {
      cancelled = true;

      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [file]);

  useEffect(() => {
    if (!pdf || !canvasRef.current) return;

    let cancelled = false;
    let renderTask;

    async function renderPage() {
      setRendering(true);

      try {
        const page = await pdf.getPage(pageNumber);

        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;

        if (!canvas) return;

        const context = canvas.getContext("2d");
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.ceil(viewport.width * pixelRatio);
        canvas.height = Math.ceil(viewport.height * pixelRatio);

        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        context.setTransform(
          pixelRatio,
          0,
          0,
          pixelRatio,
          0,
          0
        );

        renderTask = page.render({
          canvasContext: context,
          viewport
        });

        await renderTask.promise;
      } catch (err) {
        if (
          !cancelled &&
          err?.name !== "RenderingCancelledException"
        ) {
          console.error("PDF rendering error:", err);
          setError("Unable to render this page.");
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdf, pageNumber, scale]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (!fullscreen) return;

      if (event.key === "Escape") {
        setFullscreen(false);
      }

      if (event.key === "ArrowLeft") {
        setPageNumber(old => Math.max(1, old - 1));
      }

      if (event.key === "ArrowRight") {
        setPageNumber(old => Math.min(numPages, old + 1));
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [fullscreen, numPages]);

  return (
    <div
      className={`min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-[#101827] ${
        fullscreen
          ? "fixed inset-0 z-[100] overflow-auto rounded-none"
          : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`rounded-xl p-2 ${
              variant === "converted"
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-blue-500/10 text-blue-400"
            }`}
          >
            {variant === "converted" ? (
              <FileCheck size={19} />
            ) : (
              <FileText size={19} />
            )}
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold">{title}</h3>

            <p className="text-xs text-slate-500">
              {loading
                ? "Loading document..."
                : error
                  ? "Preview unavailable"
                  : `${numPages} pages`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setScale(old =>
                Math.max(0.4, Number((old - 0.2).toFixed(1)))
              )
            }
            disabled={!pdf || scale <= 0.4}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
            title="Zoom out"
          >
            <ZoomOut size={17} />
          </button>

          <span className="min-w-12 text-center text-xs text-slate-400">
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            onClick={() =>
              setScale(old =>
                Math.min(3, Number((old + 0.2).toFixed(1)))
              )
            }
            disabled={!pdf || scale >= 3}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
            title="Zoom in"
          >
            <ZoomIn size={17} />
          </button>

          <button
            type="button"
            onClick={() => setScale(1)}
            disabled={!pdf}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
            title="Reset zoom"
          >
            <RotateCcw size={16} />
          </button>

          <button
            type="button"
            onClick={() => setFullscreen(old => !old)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"
            title="Fullscreen"
          >
            {fullscreen ? (
              <Minimize size={17} />
            ) : (
              <Maximize2 size={17} />
            )}
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex min-h-80 flex-col items-center justify-center gap-3">
          <Loader2
            className="animate-spin text-blue-400"
            size={32}
          />
          <p className="text-sm text-slate-400">
            Loading PDF preview...
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
          <AlertCircle size={32} className="text-red-400" />
          <p className="max-w-sm text-sm text-red-300">{error}</p>
        </div>
      )}

      {pdf && !loading && !error && (
        <>
          <div className="grid min-w-0 grid-cols-[65px_1fr] sm:grid-cols-[90px_1fr]">
            <div className="max-h-[620px] space-y-2 overflow-y-auto border-r border-slate-800 bg-[#0a1220] p-2">
              {Array.from(
                { length: numPages },
                (_, index) => index + 1
              ).map(number => (
                <button
                  key={number}
                  type="button"
                  onClick={() => setPageNumber(number)}
                  className={`w-full rounded-lg border p-2 text-center text-xs font-bold ${
                    pageNumber === number
                      ? "border-blue-500 bg-blue-500/10 text-blue-400"
                      : "border-slate-800 text-slate-400 hover:border-slate-600"
                  }`}
                >
                  {number}
                </button>
              ))}
            </div>

            <div
              className={`relative flex min-w-0 items-start justify-center overflow-auto bg-[#080d18] p-3 sm:p-6 ${
                fullscreen
                  ? "min-h-screen"
                  : "min-h-[430px] max-h-[620px]"
              }`}
            >
              {rendering && (
                <div className="absolute right-4 top-4 z-10 rounded-lg bg-slate-900/90 p-2">
                  <Loader2
                    size={17}
                    className="animate-spin text-blue-400"
                  />
                </div>
              )}

              <div className="max-w-full overflow-auto rounded shadow-2xl">
                <canvas
                  ref={canvasRef}
                  className="block h-auto max-w-full bg-white"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 p-3 sm:px-5">
            <button
              type="button"
              onClick={() =>
                setPageNumber(old => Math.max(1, old - 1))
              }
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
                onChange={event => {
                  const value = Number(event.target.value);

                  if (
                    Number.isInteger(value) &&
                    value >= 1 &&
                    value <= numPages
                  ) {
                    setPageNumber(value);
                  }
                }}
                className="w-14 rounded-lg border border-slate-700 bg-[#080d18] px-2 py-1.5 text-center text-white outline-none focus:border-blue-500"
              />

              of {numPages}
            </div>

            <button
              type="button"
              onClick={() =>
                setPageNumber(old => Math.min(numPages, old + 1))
              }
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

// --------------------------------------------------
// IMAGE PAGE WORKSPACE
// --------------------------------------------------

function ImagePageWorkspace({ files, onReorder, onRemove }) {
  const [urls, setUrls] = useState([]);
  const [draggedId, setDraggedId] = useState(null);
  const [overId, setOverId] = useState(null);

  useEffect(() => {
    const generated = files.map(item => ({
      id: item.id,
      url: URL.createObjectURL(item.file)
    }));

    setUrls(generated);

    return () => {
      generated.forEach(item => {
        URL.revokeObjectURL(item.url);
      });
    };
  }, [files]);

  function handleDrop(targetId) {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setOverId(null);
      return;
    }

    const from = files.findIndex(
      item => item.id === draggedId
    );

    const to = files.findIndex(
      item => item.id === targetId
    );

    if (from !== -1 && to !== -1) {
      onReorder(from, to);
    }

    setDraggedId(null);
    setOverId(null);
  }

  return (
    <div className="min-w-0 rounded-2xl border border-slate-800 bg-[#101827] p-4 sm:p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">
            Image Pages Preview
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Drag and drop pages to change their order.
          </p>
        </div>

        <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-400">
          {files.length} {files.length === 1 ? "Page" : "Pages"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {files.map((item, index) => {
          const preview = urls.find(
            url => url.id === item.id
          );

          return (
            <div
              key={item.id}
              draggable
              onDragStart={event => {
                setDraggedId(item.id);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={event => {
                event.preventDefault();
                setOverId(item.id);
              }}
              onDrop={event => {
                event.preventDefault();
                handleDrop(item.id);
              }}
              onDragEnd={() => {
                setDraggedId(null);
                setOverId(null);
              }}
              className={`min-w-0 cursor-grab rounded-xl border p-2 transition ${
                overId === item.id
                  ? "border-blue-500 bg-blue-500/10"
                  : "border-slate-800 bg-[#0a1220]"
              } ${
                draggedId === item.id ? "opacity-40" : ""
              }`}
            >
              <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-lg bg-white p-1 sm:h-40">
                {preview && (
                  <img
                    src={preview.url}
                    alt={`Page ${index + 1}`}
                    draggable={false}
                    className="h-full w-full object-contain"
                  />
                )}

                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  className="absolute right-1 top-1 rounded-lg bg-black/75 p-1.5 text-white hover:bg-red-600"
                  title="Remove page"
                >
                  <X size={15} />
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
                  <ChevronLeft size={15} />
                </button>

                <GripVertical
                  size={15}
                  className="text-slate-600"
                />

                <button
                  type="button"
                  disabled={index === files.length - 1}
                  onClick={() => onReorder(index, index + 1)}
                  className="rounded-md border border-slate-700 p-1.5 text-slate-400 disabled:opacity-30"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --------------------------------------------------
// IMAGE PREVIEW
// --------------------------------------------------

function ImagePreview({ file }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!file) return;

    const generated = URL.createObjectURL(file);
    setUrl(generated);

    return () => {
      URL.revokeObjectURL(generated);
    };
  }, [file]);

  if (!url) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#101827]">
      <div className="border-b border-slate-800 p-4">
        <div className="flex items-center gap-2">
          <ImageIcon size={19} className="text-blue-400" />

          <div className="min-w-0">
            <h3 className="text-sm font-bold">
              Original Image
            </h3>

            <p className="truncate text-xs text-slate-500">
              {file.name}
            </p>
          </div>
        </div>
      </div>

      <div className="flex min-h-72 items-center justify-center bg-[#080d18] p-4">
        <img
          src={url}
          alt={file.name}
          className="max-h-[480px] max-w-full rounded-lg object-contain"
        />
      </div>
    </div>
  );
}

// --------------------------------------------------
// CONVERTED IMAGE RESULTS
// --------------------------------------------------

function ConvertedImages({ images }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">
            Converted Images
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Preview and download individual pages.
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
            className="overflow-hidden rounded-xl border border-slate-800 bg-[#0a1220]"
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
                <p className="truncate text-xs font-bold text-slate-200">
                  {image.filename}
                </p>

                <p className="mt-1 text-[10px] text-slate-500">
                  {formatSize(image.size)}
                </p>
              </div>

              <a
                href={image.url}
                download={image.filename}
                className="shrink-0 rounded-lg bg-emerald-600 p-2 text-white hover:bg-emerald-500"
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

// --------------------------------------------------
// MAIN PDF TOOL
// --------------------------------------------------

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
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const selectedTool = TOOLS.find(
    item => item.id === tool
  );

  const needsSinglePdf = SINGLE_PDF_TOOLS.includes(tool);

  const totalSize = files.reduce(
    (total, item) => total + item.file.size,
    0
  );

  const compressionFileTooLarge =
    tool === "compress" &&
    files.length === 1 &&
    files[0].file.size > COMPRESSION_LIMIT;

  const operationLimit =
    tool === "compress"
      ? COMPRESSION_LIMIT
      : MAX_TOTAL_SIZE;

  const uploadLimitExceeded =
    totalSize > operationLimit ||
    files.some(item => item.file.size > MAX_FILE_SIZE);

  // Clean up result URLs when a result is replaced or removed.
  useEffect(() => {
    return () => {
      if (result?.url) {
        URL.revokeObjectURL(result.url);
      }

      result?.images?.forEach(image => {
        URL.revokeObjectURL(image.url);
      });
    };
  }, [result]);

  function clearMessages() {
    setMessage("");
    setError("");
    setResult(null);
  }

  function changeTool(id) {
    setTool(id);
    setFiles([]);
    setPageRange("");
    setPageOrder("");
    setRotation("90");
    setQuality("medium");
    setImageFormat("jpg");
    setMessage("");
    setError("");
    setResult(null);
  }

  // --------------------------------------------------
  // ADD FILES
  // --------------------------------------------------

  function addFiles(fileList) {
    clearMessages();

    const incoming = Array.from(fileList || []);
    const accepted = [];
    const errors = [];

    let currentTotal = files.reduce(
      (sum, item) => sum + item.file.size,
      0
    );

    for (const file of incoming) {
      const pdf = isPdfFile(file);
      const image = isImageFile(file);

      if (file.size === 0) {
        errors.push(`${file.name} is empty.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(
          `${file.name} exceeds the 10 MB per-file limit.`
        );
        continue;
      }

      if (
        tool === "compress" &&
        file.size > COMPRESSION_LIMIT
      ) {
        errors.push(
          `${file.name} exceeds the 3 MB compression limit.`
        );
        continue;
      }

      if (tool === "images" && !image) {
        errors.push(
          "Please select JPG, PNG, WebP or AVIF images."
        );
        continue;
      }

      if (needsSinglePdf && !pdf) {
        errors.push(
          "This operation accepts PDF files only."
        );
        continue;
      }

      if (tool === "merge" && !pdf && !image) {
        errors.push(
          `${file.name} is not a supported file.`
        );
        continue;
      }

      if (
        needsSinglePdf &&
        (files.length > 0 || accepted.length > 0)
      ) {
        errors.push(
          "Select only one PDF for this operation."
        );
        continue;
      }

      if (
        tool === "compress" &&
        (files.length > 0 || accepted.length > 0)
      ) {
        errors.push(
          "Select only one PDF for compression."
        );
        continue;
      }

      const nextTotal = currentTotal + file.size;

      const operationLimit =
        tool === "compress"
          ? COMPRESSION_LIMIT
          : MAX_TOTAL_SIZE;

      if (nextTotal > operationLimit) {
        errors.push(
          tool === "compress"
            ? "The compression upload cannot exceed 3 MB."
            : "The combined upload size cannot exceed 10 MB."
        );
        continue;
      }

      accepted.push({
        id: crypto.randomUUID(),
        file
      });

      currentTotal = nextTotal;
    }

    if (accepted.length) {
      setFiles(old => [...old, ...accepted]);
    }

    if (errors.length) {
      setError(errors.join(" "));
    }
  }

  function removeFile(id) {
    setFiles(old =>
      old.filter(item => item.id !== id)
    );

    clearMessages();
  }

  function reorderFiles(from, to) {
    setFiles(old => {
      if (
        from < 0 ||
        from >= old.length ||
        to < 0 ||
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

  function moveFile(index, direction) {
    reorderFiles(index, index + direction);
  }

  // --------------------------------------------------
  // PROCESS FILES
  // --------------------------------------------------

  async function processFiles() {
    clearMessages();

    if (!files.length) {
      setError("Please select at least one file.");
      return;
    }

    if (
      files.some(item => item.file.size > MAX_FILE_SIZE)
    ) {
      setError("A file exceeds the 10 MB per-file limit.");
      return;
    }

    const operationLimit =
      tool === "compress"
        ? COMPRESSION_LIMIT
        : MAX_TOTAL_SIZE;

    if (totalSize > operationLimit) {
      setError(
        tool === "compress"
          ? "PDF compression supports a maximum upload size of 3 MB."
          : "The combined upload size cannot exceed 10 MB."
      );
      return;
    }

    if (
      tool === "compress" &&
      (
        files.length !== 1 ||
        !isPdfFile(files[0].file)
      )
    ) {
      setError("Select exactly one PDF for compression.");
      return;
    }

    if (tool === "merge" && files.length < 2) {
      setError("Select at least two files to merge.");
      return;
    }

    if (
      tool === "images" &&
      files.some(item => !isImageFile(item.file))
    ) {
      setError("Images to PDF accepts image files only.");
      return;
    }

    if (
      needsSinglePdf &&
      (
        files.length !== 1 ||
        !isPdfFile(files[0].file)
      )
    ) {
      setError("Select exactly one PDF.");
      return;
    }

    if (tool === "split" && !pageRange.trim()) {
      setError("Enter the pages you want to extract.");
      return;
    }

    if (tool === "reorder" && !pageOrder.trim()) {
      setError("Enter the new page sequence.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      formData.append("operation", tool);
      formData.append("pageRange", pageRange);
      formData.append("pageOrder", pageOrder);
      formData.append("rotation", rotation);
      formData.append("quality", quality);
      formData.append("imageFormat", imageFormat);

      files.forEach(item => {
        formData.append("files", item.file);
      });

      const response = await fetch("/api/pdf/process", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          data.error || "PDF processing failed."
        );
      }

      const blob = await response.blob();

      if (!blob.size) {
        throw new Error(
          "The server returned an empty file."
        );
      }

      const filename = getFilename(
        response,
        tool === "pdf-to-image"
          ? "pdf-images.zip"
          : "converted-document.pdf"
      );

      const contentType =
        response.headers.get("Content-Type") || "";

      const isImageOutput =
        tool === "pdf-to-image" ||
        contentType.includes("application/zip");

      const url = URL.createObjectURL(blob);

      let images = [];

      if (isImageOutput) {
        const zip = await JSZip.loadAsync(blob);

        const imageEntries = Object.values(zip.files)
          .filter(
            entry =>
              !entry.dir &&
              /\.(jpg|jpeg|png)$/i.test(entry.name)
          )
          .sort((a, b) =>
            a.name.localeCompare(b.name, undefined, {
              numeric: true
            })
          );

        if (!imageEntries.length) {
          URL.revokeObjectURL(url);

          throw new Error(
            "No images were found in the converted ZIP file."
          );
        }

        images = await Promise.all(
          imageEntries.map(async entry => {
            const imageBlob = await entry.async("blob");

            return {
              filename: entry.name.split("/").pop(),
              blob: imageBlob,
              url: URL.createObjectURL(imageBlob),
              size: imageBlob.size
            };
          })
        );
      }

      const originalSize =
        tool === "compress"
          ? files[0].file.size
          : 0;

      const outputSize = blob.size;

      const reduced =
        response.headers.get("X-Compression-Reduced") ===
        "true";

      setResult({
        kind: isImageOutput ? "images" : "pdf",
        blob,
        url,
        filename,
        size: outputSize,
        images,
        originalSize,
        reduced
      });

      if (tool === "compress") {
        if (reduced) {
          const saved = originalSize - outputSize;

          const percentage = (
            (saved / originalSize) *
            100
          ).toFixed(1);

          setMessage(
            `Compression complete. Reduced by ${formatSize(saved)} (${percentage}%).`
          );
        } else {
          setMessage(
            "The optimized version was not smaller, so the original PDF has been retained."
          );
        }
      } else if (tool === "pdf-to-image") {
        setMessage(
          `Conversion complete. ${images.length} image pages are ready to preview and download.`
        );
      } else {
        setMessage(
          "Your document is ready. Preview it and download the result."
        );
      }
    } catch (err) {
      console.error("PDF processing error:", err);

      setError(
        err.message || "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // DOWNLOAD
  // --------------------------------------------------

  function downloadFile() {
    if (!result) return;

    const link = document.createElement("a");

    link.href = result.url;
    link.download = result.filename;

    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  // --------------------------------------------------
  // UPLOAD DROP
  // --------------------------------------------------

  function handleUploadDrop(event) {
    event.preventDefault();

    if (loading) return;

    addFiles(event.dataTransfer.files);
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <main className="min-h-screen bg-[#080d18] text-white">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">

        {/* HEADER */}

      <header className="mb-8 text-center">
  <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-400">
    <FileText size={14} />
    DIGITALTOOL PDF UTILITIES
  </div>

  <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
    <TypingGradientText
      texts={[
        "Convert PDFs Easily",
        "Merge Multiple PDF Files",
        "Compress Large Documents",
        "Organize Your PDF Pages",
        "Convert Images to PDF",
      ]}
      typingSpeed={150}
      deletingSpeed={50}
      pauseDuration={1500}
      className="block min-h-[1.3em] text-4xl font-extrabold sm:text-5xl lg:text-6xl"
    />
  </h1>

  <p className="mx-auto mt-4 max-w-3xl text-sm leading-6 text-slate-400 sm:text-base">
    Convert images and PDF pages, merge documents,
    extract pages, rotate, reorder and compress PDFs.
    Preview your files before processing.
  </p>
</header>

        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">

          {/* LEFT: PREVIEW WORKSPACE */}

          <section className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Eye size={20} className="text-blue-400" />

                  <h2 className="text-lg font-bold">
                    Preview Workspace
                  </h2>
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  Preview your selected files and arrange their order.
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
                  <FileText size={34} />
                </div>

                <h3 className="text-base font-bold">
                  Your preview will appear here
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  Choose a PDF or images using the controls on the right.
                  Your selected files will appear here.
                </p>
              </div>
            )}

            {tool === "images" && files.length > 0 && (
              <ImagePageWorkspace
                files={files}
                onReorder={reorderFiles}
                onRemove={removeFile}
              />
            )}

            {files.length > 0 && tool !== "images" && (
              <div className="space-y-5">
                <div className="flex items-center gap-2 pt-2">
                  <FileText
                    size={19}
                    className="text-blue-400"
                  />

                  <h2 className="text-lg font-bold">
                    Original File Preview
                  </h2>
                </div>

                {files.map(item => (
                  <div key={item.id} className="min-w-0">
                    {isPdfFile(item.file) ? (
                      <PDFViewer
                        file={item.file}
                        title={item.file.name}
                      />
                    ) : (
                      <ImagePreview file={item.file} />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* CONVERTED RESULT */}

            {files.length > 0 && (
              <div className="space-y-3 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileCheck
                      size={19}
                      className="text-emerald-400"
                    />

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
                  <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-[#101827] p-6 text-center">
                    <FileCheck
                      size={32}
                      className="mb-4 text-slate-600"
                    />

                    <h4 className="text-sm font-bold text-slate-300">
                      Your result will appear here
                    </h4>

                    <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
                      Process your document using the options on the right.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* RIGHT: CONTROLS */}

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-5">

            {/* TOOL SELECTOR */}

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <div className="mb-3">
                <h2 className="text-sm font-bold">
                  Choose PDF Tool
                </h2>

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
                      className={`flex min-h-[72px] flex-col items-start justify-center gap-2 rounded-xl border p-3 text-left transition ${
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

            {/* UPLOAD PANEL */}

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <div className="mb-3">
                <h3 className="text-sm font-bold">
                  Upload Files
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {tool === "compress"
                    ? "Maximum 3 MB for compression."
                    : "Maximum 10 MB combined per request."}
                </p>
              </div>

              <input
                ref={inputRef}
                type="file"
                multiple={!needsSinglePdf}
                accept={
                  tool === "images"
                    ? ".jpg,.jpeg,.png,.webp,.avif"
                    : tool === "merge"
                      ? ".pdf,.jpg,.jpeg,.png,.webp,.avif"
                      : ".pdf"
                }
                className="hidden"
                onChange={event => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />

              <div
                onDragOver={event => event.preventDefault()}
                onDrop={handleUploadDrop}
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
                          <GripVertical
                            size={15}
                            className="shrink-0 text-slate-600"
                          />
                        )}

                        {isPdfFile(item.file) ? (
                          <FileText
                            size={17}
                            className="shrink-0 text-blue-400"
                          />
                        ) : (
                          <ImageIcon
                            size={17}
                            className="shrink-0 text-purple-400"
                          />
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
                              onClick={() => moveFile(index, -1)}
                              disabled={index === 0 || loading}
                              className="text-slate-500 hover:text-white disabled:opacity-20"
                              title="Move up"
                            >
                              <ArrowUp size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => moveFile(index, 1)}
                              disabled={
                                index === files.length - 1 ||
                                loading
                              }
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
                        uploadLimitExceeded
                          ? "text-red-400"
                          : "text-slate-300"
                      }`}
                    >
                      {formatSize(totalSize)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* TOOL SETTINGS */}

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <h3 className="mb-4 text-sm font-bold">
                Tool Settings
              </h3>

              {tool === "images" && (
                <div className="rounded-xl bg-[#0a1220] p-3">
                  <p className="text-xs font-bold text-slate-300">
                    Images to PDF
                  </p>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Arrange your images in the preview workspace.
                    Their displayed order determines the order of PDF pages.
                  </p>
                </div>
              )}

              {tool === "pdf-to-image" && (
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-300">
                    Output image format

                    <select
                      value={imageFormat}
                      onChange={event =>
                        setImageFormat(event.target.value)
                      }
                      className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                    >
                      <option value="jpg">
                        JPG (Recommended)
                      </option>

                      <option value="png">
                        PNG
                      </option>
                    </select>
                  </label>

                  <label className="block text-xs font-bold text-slate-300">
                    Pages to convert (optional)

                    <input
                      value={pageRange}
                      onChange={event =>
                        setPageRange(event.target.value)
                      }
                      placeholder="Example: 1-3, 5"
                      className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                    />

                    <span className="mt-2 block text-xs font-normal leading-5 text-slate-500">
                      Leave empty to convert all pages. Maximum 50 pages per conversion.
                    </span>
                  </label>

                  <p className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-xs leading-5 text-blue-300">
                    Each PDF page is rendered as an image.
                    Multiple pages are packaged into one ZIP file.
                  </p>
                </div>
              )}

              {tool === "merge" && (
                <div className="rounded-xl bg-[#0a1220] p-3">
                  <p className="text-xs font-bold text-slate-300">
                    Merge documents
                  </p>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Add at least two PDF files or supported images.
                    Arrange the files in the required order before merging.
                  </p>
                </div>
              )}

              {tool === "split" && (
                <label className="block text-xs font-bold text-slate-300">
                  Pages to extract

                  <input
                    value={pageRange}
                    onChange={event =>
                      setPageRange(event.target.value)
                    }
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
                    onChange={event =>
                      setPageOrder(event.target.value)
                    }
                    placeholder="Example: 3,1,2,4"
                    className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                  />

                  <span className="mt-2 block text-xs font-normal leading-5 text-slate-500">
                    Enter the complete new page order using page numbers.
                  </span>
                </label>
              )}

              {tool === "rotate" && (
                <label className="block text-xs font-bold text-slate-300">
                  Rotation angle

                  <select
                    value={rotation}
                    onChange={event =>
                      setRotation(event.target.value)
                    }
                    className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                  >
                    <option value="90">
                      90° clockwise
                    </option>

                    <option value="180">
                      180°
                    </option>

                    <option value="270">
                      270° clockwise
                    </option>
                  </select>
                </label>
              )}

              {tool === "compress" && (
                <div>
                  <label className="block text-xs font-bold text-slate-300">
                    Compression mode

                    <select
                      value={quality}
                      onChange={event =>
                        setQuality(event.target.value)
                      }
                      className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-3 py-3 text-sm text-white outline-none focus:border-blue-500"
                    >
                      <option value="high">
                        High quality
                      </option>

                      <option value="medium">
                        Balanced
                      </option>

                      <option value="low">
                        Smaller file
                      </option>
                    </select>
                  </label>

                  <p className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-5 text-amber-300">
                    Maximum PDF size for compression: 3 MB.
                    Strong compression converts pages into JPEG images.
                    Selectable text, links, forms and other interactive
                    PDF elements will not be retained.
                  </p>
                </div>
              )}
            </div>

            {/* ERROR */}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs leading-5 text-red-300"
              >
                <AlertCircle
                  size={17}
                  className="mt-0.5 shrink-0"
                />

                <span>{error}</span>
              </div>
            )}

            {/* SUCCESS */}

            {message && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs leading-5 text-emerald-300"
              >
                <CheckCircle2
                  size={17}
                  className="mt-0.5 shrink-0"
                />

                <span>{message}</span>
              </div>
            )}

            {/* PROCESS AND DOWNLOAD */}

            <div className="rounded-2xl border border-slate-800 bg-[#101827] p-4">
              <button
                type="button"
                onClick={processFiles}
                disabled={
                  loading ||
                  !files.length ||
                  compressionFileTooLarge ||
                  uploadLimitExceeded
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? (
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <RefreshCw size={18} />
                )}

                {loading ? "Processing..." : "Process"}
              </button>

              {result && (
                <>
                  <div className="my-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 size={17} />

                      <span className="text-xs font-bold">
                        Result ready
                      </span>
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

                        {result.reduced && (
                          <p className="mt-2 text-xs font-bold text-emerald-400">
                            Saved{" "}
                            {formatSize(
                              result.originalSize - result.size
                            )}
                            {" "}(
                            {(
                              (
                                (result.originalSize - result.size) /
                                result.originalSize
                              ) * 100
                            ).toFixed(1)}
                            %)
                          </p>
                        )}

                        {!result.reduced && (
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
                    onClick={downloadFile}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-500"
                  >
                    <Download size={18} />

                    Download{" "}
                    {result.kind === "images" ? "ZIP" : "PDF"}
                  </button>
                </>
              )}

              <p className="mt-3 text-center text-[10px] leading-5 text-slate-500">
                {tool === "compress"
                  ? "Compression upload limit: 3 MB."
                  : "Combined upload limit: 10 MB per request."}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
