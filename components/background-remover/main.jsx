
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Image as ImageIcon,
  Palette,
  Eraser,
  Scan,
  PenTool,
  Type,
  Layers,
  Upload,
  Trash2,
  AlertCircle,
  ImagePlus,
  WandSparkles,
  ShieldCheck,
  Brush,
  Square,
  Lasso,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize,
  RotateCcw,
  Move,
  SlidersHorizontal,
  Download,
  Eye,
} from "lucide-react";

import BackgroundChanger from "./BackgroundChanger";

// ============================================================
// IMAGE TOOL CONFIGURATION
// ============================================================

export const IMAGE_TOOLS = [
  {
    id: "background-changer",
    label: "Background Changer",
    navLabel: "BG Changer",
    title: "Background Changer",
    description: "Replace your image background with a new color or image.",
    icon: Palette,
  },
  {
    id: "logo-remover",
    label: "Logo Remover",
    navLabel: "Logo Remover",
    title: "Logo Remover",
    description: "Remove unwanted logos and marks from your images.",
    icon: Eraser,
  },
  {
    id: "object-remover",
    label: "Object Remover",
    navLabel: "Object Remover",
    title: "Object Remover",
    description: "Select unwanted objects directly on your images.",
    icon: Scan,
  },
  {
    id: "signature-remover",
    label: "Signature Remover",
    navLabel: "Signature",
    title: "Signature Remover",
    description: "Select signatures and handwritten marks.",
    icon: PenTool,
  },
  {
    id: "text-remover",
    label: "Text Remover",
    navLabel: "Text Remover",
    title: "Text Remover",
    description: "Select unwanted text from your images.",
    icon: Type,
  },
  {
    id: "transparent-background",
    label: "Transparent Background",
    navLabel: "Transparent BG",
    title: "Transparent Background",
    description: "Prepare your image for a transparent background.",
    icon: Layers,
  },
  {
    id: "white-background",
    label: "White Background",
    navLabel: "White BG",
    title: "White Background",
    description: "Prepare your image for a clean white background.",
    icon: ImageIcon,
  },
];

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const ACCEPTED_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
];

const formatSize = (bytes) => {
  if (!bytes) return "0 KB";

  const units = ["B", "KB", "MB", "GB"];

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
};

const validateImage = (file) => {
  if (!file || file.size <= 0) return false;

  const extension = file.name.split(".").pop()?.toLowerCase();

  return (
    ACCEPTED_TYPES.includes(file.type) ||
    ACCEPTED_EXTENSIONS.includes(extension)
  );
};

// ============================================================
// HEADER
// ============================================================

function StudioHeader() {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/20 bg-gradient-to-br from-blue-500/20 to-violet-500/20">
          <WandSparkles className="h-5 w-5 text-blue-400" />
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Image Editing Studio
          </h1>

          <p className="mt-1 text-xs text-slate-500">
            Select, edit and refine your images.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-[#101827] px-3 py-2">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />

        <span className="text-[11px] font-medium text-slate-400">
          Browser Workspace
        </span>
      </div>
    </header>
  );
}

// ============================================================
// TOOL SELECTOR
// ============================================================

function ToolSelector({ selectedTool, onSelect }) {
  return (
    <div className="sticky top-0 z-50 -mx-4 px-4 sm:-mx-6 sm:px-6">
      <div className="border-y border-slate-700/70 bg-[#080d19]/95 shadow-lg backdrop-blur-xl">
        <div className="grid grid-cols-2 gap-2 py-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
          {IMAGE_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = selectedTool === tool.id;

            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelect(tool.id)}
                aria-pressed={active}
                className={`flex min-w-0 items-center justify-center gap-2 rounded-lg border px-2 py-3 text-xs font-medium transition-all duration-200 sm:text-sm ${
                  active
                    ? "border-blue-500/40 bg-blue-500/15 text-blue-400 shadow-sm shadow-blue-500/10"
                    : "border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" />
                <span className="truncate">{tool.navLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// LEFT TOOLBAR
// ============================================================

const SELECTION_TOOLS = [
  { id: "move", label: "Move", icon: Move },
  { id: "brush", label: "Brush", icon: Brush },
  { id: "rectangle", label: "Rectangle", icon: Square },
  { id: "lasso", label: "Lasso", icon: Lasso },
];

function LeftToolbar({ activeTool, onChange, disabled }) {
  return (
    <div className="flex gap-2 overflow-x-auto border-b border-slate-800 bg-[#0c1422] p-3 lg:flex-col lg:border-b-0 lg:border-r lg:p-3">
      <p className="hidden px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 lg:block">
        Selection
      </p>

      {SELECTION_TOOLS.map((tool) => {
        const Icon = tool.icon;
        const active = activeTool === tool.id;

        return (
          <button
            key={tool.id}
            type="button"
            disabled={disabled}
            onClick={() => onChange(tool.id)}
            title={tool.label}
            aria-label={tool.label}
            aria-pressed={active}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-xs transition-all lg:w-full lg:flex-col lg:justify-center lg:gap-1.5 lg:px-2 lg:py-3 ${
              active
                ? "bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30"
                : "text-slate-400 hover:bg-slate-800 hover:text-white"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <Icon className="h-5 w-5" />
            <span>{tool.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ============================================================
// IMAGE CANVAS
//
// PROCESSING MASK:
// White = selected
// Black = unselected
//
// DISPLAY MASK:
// Transparent = unselected
// White = selected
//
// These two masks are deliberately separate.
// ============================================================

function ImageCanvas({
  previewUrl,
  processedPreviewUrl,
  file,
  selectionTool,
  brushSize,
  selectionRef,
  selectionResetKey,
  onMaskReady,
  onSelectionChange,
}) {
  const [imageReady, setImageReady] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [showResult, setShowResult] = useState(false);

  const maskRef = useRef(null);
  const displayMaskRef = useRef(null);

  const drawingRef = useRef(false);
  const startRef = useRef(null);
  const pointsRef = useRef([]);

  // ----------------------------------------------------------
  // GET ORIGINAL IMAGE COORDINATES
  // ----------------------------------------------------------

  const getPoint = (event) => {
    const canvas = selectionRef.current;

    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return null;

    return {
      x: Math.max(
        0,
        Math.min(
          canvas.width,
          ((event.clientX - rect.left) / rect.width) * canvas.width
        )
      ),

      y: Math.max(
        0,
        Math.min(
          canvas.height,
          ((event.clientY - rect.top) / rect.height) * canvas.height
        )
      ),
    };
  };

  // ----------------------------------------------------------
  // DRAW TO BOTH MASKS
  // ----------------------------------------------------------

  const drawMaskLine = (from, to) => {
    const processingMask = maskRef.current;
    const displayMask = displayMaskRef.current;

    if (!processingMask || !displayMask) return;

    const radius = Math.max(1, brushSize / 2);

    [processingMask, displayMask].forEach((mask) => {
      const ctx = mask.getContext("2d");

      ctx.save();

      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "#ffffff";
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = Math.max(1, brushSize);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(from.x, from.y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  };

  // ----------------------------------------------------------
  // RENDER BLUE SELECTION OVERLAY
  // ----------------------------------------------------------

  const renderOverlay = () => {
    const overlay = selectionRef.current;
    const displayMask = displayMaskRef.current;

    if (!overlay || !displayMask) return;

    const ctx = overlay.getContext("2d");

    ctx.clearRect(0, 0, overlay.width, overlay.height);

    ctx.drawImage(displayMask, 0, 0);

    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "rgba(59, 130, 246, 0.48)";
    ctx.fillRect(0, 0, overlay.width, overlay.height);

    ctx.globalCompositeOperation = "source-over";
  };

  // ----------------------------------------------------------
  // LASSO HELPERS
  // ----------------------------------------------------------

  const drawLassoPath = (ctx, points, closePath = false) => {
    if (!points.length) return;

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    points.slice(1).forEach((point) => {
      ctx.lineTo(point.x, point.y);
    });

    if (closePath) ctx.closePath();
  };

  const drawLassoPreview = () => {
    const overlay = selectionRef.current;

    if (!overlay) return;

    renderOverlay();

    const ctx = overlay.getContext("2d");

    ctx.save();

    ctx.strokeStyle = "#93c5fd";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);

    drawLassoPath(ctx, pointsRef.current);
    ctx.stroke();

    ctx.restore();
  };

  // ----------------------------------------------------------
  // POINTER DOWN
  // ----------------------------------------------------------

  const handlePointerDown = (event) => {
    if (!imageReady || selectionTool === "move") return;

    const canvas = selectionRef.current;
    const point = getPoint(event);

    if (!canvas || !point) return;

    event.preventDefault();

    drawingRef.current = true;
    startRef.current = point;
    pointsRef.current = [point];

    canvas.setPointerCapture(event.pointerId);

    if (selectionTool === "brush") {
      drawMaskLine(point, point);
      renderOverlay();
      onSelectionChange?.();
    }
  };

  // ----------------------------------------------------------
  // POINTER MOVE
  // ----------------------------------------------------------

  const handlePointerMove = (event) => {
    if (!drawingRef.current) return;

    const point = getPoint(event);

    if (!point) return;

    const overlay = selectionRef.current;
    const ctx = overlay.getContext("2d");

    if (selectionTool === "brush") {
      const previous =
        pointsRef.current[pointsRef.current.length - 1];

      drawMaskLine(previous, point);
      pointsRef.current.push(point);

      renderOverlay();
    }

    if (selectionTool === "rectangle") {
      renderOverlay();

      const start = startRef.current;

      const x = Math.min(start.x, point.x);
      const y = Math.min(start.y, point.y);
      const width = Math.abs(point.x - start.x);
      const height = Math.abs(point.y - start.y);

      ctx.save();

      ctx.fillStyle = "rgba(59, 130, 246, 0.20)";
      ctx.strokeStyle = "#60a5fa";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);

      ctx.fillRect(x, y, width, height);
      ctx.strokeRect(x, y, width, height);

      ctx.restore();
    }

    if (selectionTool === "lasso") {
      pointsRef.current.push(point);
      drawLassoPreview();
    }
  };

  // ----------------------------------------------------------
  // POINTER UP
  // ----------------------------------------------------------

  const handlePointerUp = (event) => {
    if (!drawingRef.current) return;

    const processingMask = maskRef.current;
    const displayMask = displayMaskRef.current;

    const endPoint = getPoint(event);

    if (!processingMask || !displayMask) {
      drawingRef.current = false;
      return;
    }

    if (selectionTool === "rectangle" && endPoint) {
      const start = startRef.current;

      const x = Math.min(start.x, endPoint.x);
      const y = Math.min(start.y, endPoint.y);
      const width = Math.abs(endPoint.x - start.x);
      const height = Math.abs(endPoint.y - start.y);

      [processingMask, displayMask].forEach((mask) => {
        const ctx = mask.getContext("2d");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, width, height);
      });
    }

    if (
      selectionTool === "lasso" &&
      pointsRef.current.length > 2
    ) {
      [processingMask, displayMask].forEach((mask) => {
        const ctx = mask.getContext("2d");

        drawLassoPath(ctx, pointsRef.current, true);

        ctx.fillStyle = "#ffffff";
        ctx.fill();
      });
    }

    drawingRef.current = false;
    startRef.current = null;
    pointsRef.current = [];

    renderOverlay();
    onSelectionChange?.();
  };

  // ----------------------------------------------------------
  // IMAGE INITIALIZATION
  // ----------------------------------------------------------

  const handleImageLoad = (event) => {
    const image = event.currentTarget;

    const processingMask = document.createElement("canvas");

    processingMask.width = image.naturalWidth;
    processingMask.height = image.naturalHeight;

    const processingCtx = processingMask.getContext("2d");

    // Processing mask: black means unselected.
    processingCtx.fillStyle = "#000000";
    processingCtx.fillRect(
      0,
      0,
      processingMask.width,
      processingMask.height
    );

    const displayMask = document.createElement("canvas");

    displayMask.width = image.naturalWidth;
    displayMask.height = image.naturalHeight;

    // Display mask starts completely transparent.
    displayMask.getContext("2d").clearRect(
      0,
      0,
      displayMask.width,
      displayMask.height
    );

    maskRef.current = processingMask;
    displayMaskRef.current = displayMask;

    const overlay = selectionRef.current;

    overlay.width = image.naturalWidth;
    overlay.height = image.naturalHeight;

    overlay.getContext("2d").clearRect(
      0,
      0,
      overlay.width,
      overlay.height
    );

    onMaskReady?.(processingMask);

    setImageReady(true);
    setZoom(100);
    setShowResult(false);
  };

  // ----------------------------------------------------------
  // RESET INTERNAL DISPLAY MASK
  // ----------------------------------------------------------

  useEffect(() => {
    const displayMask = displayMaskRef.current;
    const processingMask = maskRef.current;

    if (!displayMask || !processingMask) return;

    displayMask.getContext("2d").clearRect(
      0,
      0,
      displayMask.width,
      displayMask.height
    );

    const ctx = processingMask.getContext("2d");

    ctx.fillStyle = "#000000";
    ctx.fillRect(
      0,
      0,
      processingMask.width,
      processingMask.height
    );

    renderOverlay();
  }, [selectionResetKey]);

  // ----------------------------------------------------------
  // NEW IMAGE
  // ----------------------------------------------------------

  useEffect(() => {
    setImageReady(false);
    setShowResult(false);

    maskRef.current = null;
    displayMaskRef.current = null;

    drawingRef.current = false;
    pointsRef.current = [];
  }, [previewUrl]);

  // ----------------------------------------------------------
  // SHOW RESULT AUTOMATICALLY
  // ----------------------------------------------------------

  useEffect(() => {
    setShowResult(Boolean(processedPreviewUrl));
  }, [processedPreviewUrl]);

  return (
    <div className="flex min-h-[420px] flex-1 flex-col bg-[#080d19]">

      {/* CANVAS TOOLBAR */}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0c1422] px-4 py-3">

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span
            className={`h-2 w-2 rounded-full ${
              imageReady ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />

          {showResult ? "Processed result" : imageReady ? "Image loaded" : "Preparing workspace"}
        </div>

        <div className="flex flex-wrap items-center gap-2">

          {processedPreviewUrl && (
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080d19] p-1">
              <button
                type="button"
                onClick={() => setShowResult(false)}
                className={`rounded-md px-3 py-1.5 text-[11px] font-medium transition ${
                  !showResult
                    ? "bg-blue-500/20 text-blue-400"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Original
              </button>

              <button
                type="button"
                onClick={() => setShowResult(true)}
                className={`rounded-md px-3 py-1.5 text-[11px] font-medium transition ${
                  showResult
                    ? "bg-emerald-500/20 text-emerald-400"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Result
              </button>
            </div>
          )}

          <div className="flex items-center gap-1">

            <button
              type="button"
              onClick={() => setZoom((v) => Math.max(25, v - 25))}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>

            <span className="min-w-12 text-center text-[11px] text-slate-400">
              {zoom}%
            </span>

            <button
              type="button"
              onClick={() => setZoom((v) => Math.min(200, v + 25))}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setZoom(100)}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Reset zoom"
            >
              <Maximize className="h-4 w-4" />
            </button>

          </div>
        </div>
      </div>

      {/* IMAGE WORKSPACE */}

      <div className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6">

        <div
          className="relative inline-block max-w-full overflow-hidden rounded-lg border border-slate-700/70 bg-[#111b2b] shadow-2xl"
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: "center",
          }}
        >

          {showResult && processedPreviewUrl ? (
            <img
              src={processedPreviewUrl}
              alt="Processed image result"
              draggable={false}
              className="pointer-events-none block max-h-[65vh] max-w-full select-none object-contain"
            />
          ) : (
            <>
              <img
                src={previewUrl}
                alt={file?.name || "Image being edited"}
                onLoad={handleImageLoad}
                draggable={false}
                className="pointer-events-none block max-h-[65vh] max-w-full select-none object-contain"
              />

              <canvas
                ref={selectionRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`absolute inset-0 block h-full w-full ${
                  selectionTool === "move"
                    ? "pointer-events-none"
                    : "cursor-crosshair"
                }`}
                style={{
                  touchAction: "none",
                }}
              />
            </>
          )}

        </div>
      </div>

      {/* TOOL INSTRUCTIONS */}

      <div className="border-t border-slate-800 px-4 py-2.5 text-center text-[10px] text-slate-500">

        {showResult && "You are viewing the processed image result."}

        {!showResult && selectionTool === "brush" &&
          "Drag over the subject to select only the painted area."}

        {!showResult && selectionTool === "rectangle" &&
          "Click and drag to select a rectangular area."}

        {!showResult && selectionTool === "lasso" &&
          "Draw around the subject to create a freehand selection."}

        {!showResult && selectionTool === "move" &&
          "Choose a selection tool to mark an area."}

      </div>
    </div>
  );
}

// ============================================================
// SETTINGS PANEL
// ============================================================

function SettingsPanel({
  activeTool,
  selectionTool,
  brushSize,
  setBrushSize,
  file,
  selectionCount,
  children,
}) {
  const showBrush = selectionTool === "brush";

  return (
    <aside className="w-full shrink-0 border-t border-slate-800 bg-[#0c1422] lg:w-[270px] lg:border-l lg:border-t-0">

      <div className="border-b border-slate-800 px-4 py-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-blue-400" />

          <h3 className="text-xs font-semibold text-white">
            Tool Settings
          </h3>
        </div>
      </div>

      <div className="space-y-5 p-4">

        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Selected Tool
          </p>

          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3">
            <p className="text-xs font-semibold text-blue-300">
              {activeTool.title}
            </p>

            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              {activeTool.description}
            </p>
          </div>
        </div>

        {/* SHARED SELECTION SETTINGS */}

        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Selection Settings
          </p>

          {showBrush ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs text-slate-300">
                  Brush Size
                </label>

                <span className="text-xs tabular-nums text-blue-400">
                  {brushSize}px
                </span>
              </div>

              <input
                type="range"
                min="5"
                max="100"
                step="1"
                value={brushSize}
                onChange={(event) =>
                  setBrushSize(Number(event.target.value))
                }
                className="w-full accent-blue-500"
              />
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-slate-500">
              {selectionTool === "rectangle" &&
                "Drag across the image to select a rectangular area."}

              {selectionTool === "lasso" &&
                "Draw a freehand outline around the subject."}

              {selectionTool === "move" &&
                "Choose Brush, Rectangle or Lasso to start selecting."}
            </p>
          )}
        </div>

        {/* CHILD TOOL SETTINGS */}

        {children}

        {/* IMAGE INFORMATION */}

        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Image Information
          </p>

          <div className="space-y-2 rounded-xl border border-slate-800 bg-[#101827] p-3">

            <div className="flex justify-between gap-2 text-[11px]">
              <span className="text-slate-500">File</span>

              <span className="max-w-[120px] truncate text-slate-300">
                {file?.name || "No image"}
              </span>
            </div>

            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Size</span>

              <span className="text-slate-300">
                {file ? formatSize(file.size) : "—"}
              </span>
            </div>

            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Selection</span>

              <span className="text-slate-300">
                {selectionCount > 0 ? "Created" : "None"}
              </span>
            </div>

          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#101827] p-3">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />

            <p className="text-[10px] leading-relaxed text-slate-500">
              Your image is processed locally in the browser.
            </p>
          </div>
        </div>

      </div>
    </aside>
  );
}

// ============================================================
// MAIN PARENT COMPONENT
// ============================================================

export default function BackgroundRemoverInterfaceMain() {
  const [selectedTool, setSelectedTool] = useState(
    "background-changer"
  );

  const [selectionTool, setSelectionTool] = useState("brush");
  const [brushSize, setBrushSize] = useState(30);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [selectionMaskCanvas, setSelectionMaskCanvas] =
    useState(null);

  const [selectionResetKey, setSelectionResetKey] = useState(0);

  const [selectionCount, setSelectionCount] = useState(0);

  const [processedImage, setProcessedImage] = useState(null);
  const [processedPreviewUrl, setProcessedPreviewUrl] = useState(null);

  const [error, setError] = useState("");

  const selectionRef = useRef(null);
  const fileInputRef = useRef(null);

  const activeTool =
    IMAGE_TOOLS.find((tool) => tool.id === selectedTool) ||
    IMAGE_TOOLS[0];

  const ActiveIcon = activeTool.icon;

  // ----------------------------------------------------------
  // CLEAN UP ORIGINAL IMAGE URL
  // ----------------------------------------------------------

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // ----------------------------------------------------------
  // PROCESSED IMAGE PREVIEW URL
  // ----------------------------------------------------------

  useEffect(() => {
    if (!processedImage?.blob) {
      setProcessedPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(processedImage.blob);

    setProcessedPreviewUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [processedImage]);

  // ----------------------------------------------------------
  // TOOL SELECTION
  // ----------------------------------------------------------

  const selectTool = (toolId) => {
    if (selectedTool === toolId) return;

    setSelectedTool(toolId);
    setSelectionTool("brush");
    setError("");
    setProcessedImage(null);
  };

  // ----------------------------------------------------------
  // UPLOAD IMAGE
  // ----------------------------------------------------------

  const uploadImage = (newFile) => {
    if (!newFile) return;

    if (!validateImage(newFile)) {
      setError(
        "Please upload a valid JPG, PNG, WebP or AVIF image."
      );
      return;
    }

    const url = URL.createObjectURL(newFile);

    setPreviewUrl(url);
    setFile(newFile);

    setSelectionMaskCanvas(null);
    setSelectionCount(0);
    setSelectionResetKey((v) => v + 1);

    setProcessedImage(null);
    setError("");
  };

  // ----------------------------------------------------------
  // CLEAR SELECTION
  // ----------------------------------------------------------

  const clearSelection = () => {
    if (selectionMaskCanvas) {
      const maskCtx = selectionMaskCanvas.getContext("2d");

      // Processing mask: black = unselected.
      maskCtx.fillStyle = "#000000";

      maskCtx.fillRect(
        0,
        0,
        selectionMaskCanvas.width,
        selectionMaskCanvas.height
      );
    }

    // Also clear the internal transparent display mask.
    setSelectionResetKey((v) => v + 1);

    if (selectionRef.current) {
      const overlayCtx = selectionRef.current.getContext("2d");

      overlayCtx.clearRect(
        0,
        0,
        selectionRef.current.width,
        selectionRef.current.height
      );
    }

    setSelectionCount(0);
    setProcessedImage(null);
    setError("");
  };

  // ----------------------------------------------------------
  // RESET EDITOR
  // ----------------------------------------------------------

  const resetEditor = () => {
    clearSelection();

    setSelectionTool("brush");
    setBrushSize(30);
    setError("");
  };

  // ----------------------------------------------------------
  // REMOVE IMAGE
  // ----------------------------------------------------------

  const removeImage = () => {
    setFile(null);
    setPreviewUrl(null);

    setSelectionMaskCanvas(null);
    setSelectionCount(0);
    setSelectionResetKey((v) => v + 1);

    setProcessedImage(null);
    setError("");
  };

  // ----------------------------------------------------------
  // DOWNLOAD RESULT
  // ----------------------------------------------------------

  const downloadImage = () => {
    if (!processedImage?.blob) return;

    const url = URL.createObjectURL(processedImage.blob);

    const link = document.createElement("a");

    link.href = url;
    link.download =
      processedImage.fileName || "edited-image.png";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // ----------------------------------------------------------
  // BACKGROUND CHANGER RESULT
  // ----------------------------------------------------------

  const handleBackgroundResult = (result) => {
    if (!result?.blob) {
      setError("The tool did not return a valid image result.");
      return;
    }

    setProcessedImage(result);
    setError("");
  };

  // ----------------------------------------------------------
  // CHILD COMPONENT RENDERING
  // ----------------------------------------------------------

  const renderToolSettings = () => {
    switch (selectedTool) {
      case "background-changer":
        return (
          <BackgroundChanger
            imageSrc={previewUrl}
            selectionMaskCanvas={selectionMaskCanvas}
            onResult={handleBackgroundResult}
            onError={setError}
          />
        );

      case "logo-remover":
        return (
          <ToolPlaceholder
            title="Logo Remover"
            description="Logo removal controls will be added here."
          />
        );

      case "object-remover":
        return (
          <ToolPlaceholder
            title="Object Remover"
            description="Object removal controls will be added here."
          />
        );

      case "signature-remover":
        return (
          <ToolPlaceholder
            title="Signature Remover"
            description="Signature removal controls will be added here."
          />
        );

      case "text-remover":
        return (
          <ToolPlaceholder
            title="Text Remover"
            description="Text removal controls will be added here."
          />
        );

      case "transparent-background":
        return (
          <ToolPlaceholder
            title="Transparent Background"
            description="Transparent background controls will be added here."
          />
        );

      case "white-background":
        return (
          <ToolPlaceholder
            title="White Background"
            description="White background controls will be added here."
          />
        );

      default:
        return null;
    }
  };

  // ----------------------------------------------------------
  // UI
  // ----------------------------------------------------------

  return (
    <main className="min-h-screen w-full bg-[#080d19] text-white">

      <div className="mx-auto max-w-[1250px] px-4 py-5 sm:px-6 sm:py-7">

        <StudioHeader />

        <ToolSelector
          selectedTool={selectedTool}
          onSelect={selectTool}
        />

        {/* EDITOR HEADING */}

        <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10">
              <ActiveIcon className="h-5 w-5 text-blue-400" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-white">
                {activeTool.title}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {activeTool.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 transition-colors hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              Replace Image
            </button>

            <button
              type="button"
              onClick={removeImage}
              disabled={!file}
              className="rounded-lg border border-slate-700 p-2 text-slate-400 transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-30"
              aria-label="Remove image"
            >
              <Trash2 className="h-4 w-4" />
            </button>

          </div>
        </div>

        {/* FILE INPUT */}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={(event) => {
            uploadImage(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        {/* EDITOR WORKSPACE */}

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0c1422]">

          {!file || !previewUrl ? (

            <div className="flex min-h-[480px] flex-col items-center justify-center p-6 text-center">

              <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-slate-700 bg-[#101827]">
                <ImagePlus className="h-9 w-9 text-slate-500" />
              </div>

              <h3 className="text-base font-semibold text-white">
                Upload an Image to Get Started
              </h3>

              <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
                Choose an image from your device to start editing.
                Select specific areas using the available selection tools.
              </p>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-6 flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 text-xs font-semibold text-white shadow-lg shadow-blue-600/10 transition-all hover:from-blue-500 hover:to-indigo-500"
              >
                <Upload className="h-4 w-4" />
                Upload Image
              </button>

              <p className="mt-4 text-[10px] text-slate-600">
                JPG, JPEG, PNG, WebP and AVIF supported
              </p>

            </div>

          ) : (

            <>

              <div className="grid min-h-[520px] grid-cols-1 lg:grid-cols-[76px_minmax(0,1fr)_270px]">

                <LeftToolbar
                  activeTool={selectionTool}
                  onChange={setSelectionTool}
                  disabled={!file}
                />

                <ImageCanvas
                  previewUrl={previewUrl}
                  processedPreviewUrl={processedPreviewUrl}
                  file={file}
                  selectionTool={selectionTool}
                  brushSize={brushSize}
                  selectionRef={selectionRef}
                  selectionResetKey={selectionResetKey}
                  onMaskReady={setSelectionMaskCanvas}
                  onSelectionChange={() => {
                    setSelectionCount((value) => value + 1);
                    setProcessedImage(null);
                  }}
                />

                <SettingsPanel
                  activeTool={activeTool}
                  selectionTool={selectionTool}
                  brushSize={brushSize}
                  setBrushSize={setBrushSize}
                  file={file}
                  selectionCount={selectionCount}
                >
                  {renderToolSettings()}
                </SettingsPanel>

              </div>

              {/* SHARED ACTION BAR */}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0a1220] px-4 py-3">

                <div className="flex flex-wrap items-center gap-1">

                  <button
                    type="button"
                    disabled
                    title="Undo history will be enabled with the shared history engine."
                    className="flex cursor-not-allowed items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-slate-600"
                  >
                    <Undo2 className="h-4 w-4" />
                    Undo
                  </button>

                  <button
                    type="button"
                    disabled
                    title="Redo history will be enabled with the shared history engine."
                    className="flex cursor-not-allowed items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-slate-600"
                  >
                    <Redo2 className="h-4 w-4" />
                    Redo
                  </button>

                  <button
                    type="button"
                    onClick={clearSelection}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <Eraser className="h-4 w-4" />
                    Clear Selection
                  </button>

                  <button
                    type="button"
                    onClick={resetEditor}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                  </button>

                </div>

                <div className="flex items-center gap-2">

                  {processedImage?.blob ? (
                    <button
                      type="button"
                      onClick={downloadImage}
                      className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg transition-all hover:from-emerald-500 hover:to-green-500"
                    >
                      <Download className="h-4 w-4" />
                      Download Result
                    </button>
                  ) : (
                    <div className="rounded-lg border border-slate-800 px-4 py-2 text-[11px] text-slate-500">
                      {selectedTool === "background-changer"
                        ? "Use Apply Background in Tool Settings"
                        : "Tool processing will be connected separately"}
                    </div>
                  )}

                </div>
              </div>

            </>
          )}
        </section>

        {/* ERROR / STATUS */}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-300">

            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              className="ml-auto text-amber-300/70 hover:text-white"
              aria-label="Dismiss message"
            >
              ×
            </button>

          </div>
        )}

        {/* FOOTER */}

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">

          <div className="flex items-center gap-2">
            <WandSparkles className="h-4 w-4 text-blue-400" />

            <span className="text-xs font-medium text-slate-400">
              DigiTool Image Studio
            </span>
          </div>

          <p className="text-xs text-slate-600">
            Smart Tools. Simplified.
          </p>

        </footer>

      </div>
    </main>
  );
}

// ============================================================
// TEMPORARY CHILD PLACEHOLDER
// ============================================================

function ToolPlaceholder({ title, description }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4">

      <p className="text-xs font-semibold text-white">
        {title}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        {description}
      </p>

      <p className="mt-3 text-[10px] text-slate-600">
        This tool will use the shared image workspace and selection mask.
      </p>

    </div>
  );
}
