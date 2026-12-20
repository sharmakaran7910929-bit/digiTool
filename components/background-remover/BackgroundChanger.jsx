
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  Palette,
  RotateCcw,
  WandSparkles,
  AlertCircle,
  Move,
  ZoomIn,
  ZoomOut,
  Maximize,
  Minimize,
  Check,
} from "lucide-react";

export default function BackgroundChanger({
  imageSrc,
  selectionMaskCanvas,
  onResult,
  onError,
}) {
  const [backgroundType, setBackgroundType] = useState("color");
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [backgroundFile, setBackgroundFile] = useState(null);
  const [backgroundPreview, setBackgroundPreview] = useState("");

  const [placementMode, setPlacementMode] = useState("fill");
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  const [invertSelection, setInvertSelection] = useState(false);
  const [edgeSoftness, setEdgeSoftness] = useState(0);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const backgroundInputRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const dragRef = useRef(null);

  // Create a temporary URL for the selected background.
  useEffect(() => {
    if (!backgroundFile) {
      setBackgroundPreview("");
      return;
    }

    const url = URL.createObjectURL(backgroundFile);
    setBackgroundPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [backgroundFile]);

  const loadImage = (src) =>
    new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Unable to load image."));

      image.src = src;
    });

  // Draw the background using the user's selected placement.
  const drawBackgroundImage = (
    ctx,
    image,
    width,
    height,
    mode,
    zoomLevel,
    offset
  ) => {
    const scaleX = width / image.naturalWidth;
    const scaleY = height / image.naturalHeight;

    let scale;

    if (mode === "fit") {
      scale = Math.min(scaleX, scaleY);
    } else {
      // Fill and Custom both start by covering the canvas.
      scale = Math.max(scaleX, scaleY);
    }

    scale *= zoomLevel;

    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;

    const x = (width - drawWidth) / 2 + offset.x;
    const y = (height - drawHeight) / 2 + offset.y;

    ctx.drawImage(image, x, y, drawWidth, drawHeight);
  };

  // Create the selected subject with transparent background.
  const createSubjectCanvas = (
    originalImage,
    maskSource,
    width,
    height,
    invert,
    softness
  ) => {
    if (!maskSource?.width || !maskSource?.height) {
      throw new Error("Selection mask is empty.");
    }

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = width;
    maskCanvas.height = height;

    const maskCtx = maskCanvas.getContext("2d", {
      willReadFrequently: true,
    });

    // White = selected subject.
    // Black = unselected background.
    maskCtx.drawImage(maskSource, 0, 0, width, height);

    const maskData = maskCtx.getImageData(
      0,
      0,
      width,
      height
    );

    const pixels = maskData.data;

    for (let i = 0; i < pixels.length; i += 4) {
      const luminance =
        0.299 * pixels[i] +
        0.587 * pixels[i + 1] +
        0.114 * pixels[i + 2];

      const alpha = invert ? 255 - luminance : luminance;

      pixels[i] = 255;
      pixels[i + 1] = 255;
      pixels[i + 2] = 255;
      pixels[i + 3] = alpha;
    }

    maskCtx.putImageData(maskData, 0, 0);

    let finalMask = maskCanvas;

    if (softness > 0) {
      const softMask = document.createElement("canvas");
      softMask.width = width;
      softMask.height = height;

      const softCtx = softMask.getContext("2d");

      softCtx.filter = `blur(${softness}px)`;
      softCtx.drawImage(maskCanvas, 0, 0);
      softCtx.filter = "none";

      finalMask = softMask;
    }

    const subjectCanvas = document.createElement("canvas");
    subjectCanvas.width = width;
    subjectCanvas.height = height;

    const subjectCtx = subjectCanvas.getContext("2d");

    subjectCtx.drawImage(originalImage, 0, 0);
    subjectCtx.globalCompositeOperation = "destination-in";
    subjectCtx.drawImage(finalMask, 0, 0);
    subjectCtx.globalCompositeOperation = "source-over";

    return subjectCanvas;
  };

  // Generate the complete composition.
  const createCompositeCanvas = async () => {
    if (!imageSrc) {
      throw new Error("Please upload an image first.");
    }

    if (!selectionMaskCanvas) {
      throw new Error("Please select the subject first.");
    }

    const originalImage = await loadImage(imageSrc);

    const width = originalImage.naturalWidth;
    const height = originalImage.naturalHeight;

    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = width;
    outputCanvas.height = height;

    const outputCtx = outputCanvas.getContext("2d");

    // Draw the background.
    if (backgroundType === "color") {
      outputCtx.fillStyle = backgroundColor;
      outputCtx.fillRect(0, 0, width, height);
    } else {
      if (!backgroundPreview) {
        throw new Error("Please upload a background image.");
      }

      const backgroundImage = await loadImage(backgroundPreview);

      drawBackgroundImage(
        outputCtx,
        backgroundImage,
        width,
        height,
        placementMode,
        zoom,
        position
      );
    }

    // Extract the selected subject.
    const subjectCanvas = createSubjectCanvas(
      originalImage,
      selectionMaskCanvas,
      width,
      height,
      invertSelection,
      edgeSoftness
    );

    // Place the subject over the new background.
    outputCtx.drawImage(subjectCanvas, 0, 0);

    return outputCanvas;
  };

  // Live preview: background + selected subject.
  useEffect(() => {
    let cancelled = false;

    const renderPreview = async () => {
      const canvas = previewCanvasRef.current;

      if (
        !canvas ||
        !imageSrc ||
        !selectionMaskCanvas ||
        (backgroundType === "image" && !backgroundPreview)
      ) {
        return;
      }

      try {
        const resultCanvas = await createCompositeCanvas();

        if (cancelled) return;

        canvas.width = resultCanvas.width;
        canvas.height = resultCanvas.height;

        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(resultCanvas, 0, 0);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Preview could not be generated.");
        }
      }
    };

    renderPreview();

    return () => {
      cancelled = true;
    };
  }, [
    imageSrc,
    selectionMaskCanvas,
    backgroundType,
    backgroundColor,
    backgroundPreview,
    placementMode,
    zoom,
    position,
    invertSelection,
    edgeSoftness,
  ]);

  const resetPlacement = () => {
    setPlacementMode("fill");
    setZoom(1);
    setPosition({ x: 0, y: 0 });
  };

  const resetSettings = () => {
    setBackgroundType("color");
    setBackgroundColor("#ffffff");
    setBackgroundFile(null);
    setInvertSelection(false);
    setEdgeSoftness(0);
    resetPlacement();
    setError("");

    if (backgroundInputRef.current) {
      backgroundInputRef.current.value = "";
    }
  };

  // Start dragging the background inside the preview.
  const handlePreviewPointerDown = (event) => {
    if (backgroundType !== "image" || !backgroundPreview) return;

    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    event.currentTarget.setPointerCapture(event.pointerId);

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originalX: position.x,
      originalY: position.y,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      rectWidth: canvas.getBoundingClientRect().width,
      rectHeight: canvas.getBoundingClientRect().height,
    };
  };

  const handlePreviewPointerMove = (event) => {
    if (!dragRef.current) return;

    const drag = dragRef.current;

    const deltaX =
      (event.clientX - drag.startX) *
      (drag.canvasWidth / drag.rectWidth);

    const deltaY =
      (event.clientY - drag.startY) *
      (drag.canvasHeight / drag.rectHeight);

    setPosition({
      x: drag.originalX + deltaX,
      y: drag.originalY + deltaY,
    });
  };

  const handlePreviewPointerUp = () => {
    dragRef.current = null;
  };

  const createBlob = (canvas) =>
    new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Image export failed."));
        },
        "image/png"
      );
    });

  const handleApply = async () => {
    setError("");

    if (backgroundType === "image" && !backgroundFile) {
      setError("Please upload a background image.");
      return;
    }

    setProcessing(true);

    try {
      const outputCanvas = await createCompositeCanvas();
      const blob = await createBlob(outputCanvas);

      onResult?.({
        blob,
        fileName: "background-changed.png",
        mimeType: "image/png",
      });
    } catch (err) {
      const message =
        err.message || "Unable to change the background.";

      setError(message);
      onError?.(message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5 text-slate-200">
      {/* Background type */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            New Background
          </h3>

          <button
            type="button"
            onClick={resetSettings}
            className="flex items-center gap-1.5 text-xs text-slate-400 transition hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setBackgroundType("color")}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm transition ${
              backgroundType === "color"
                ? "border-blue-500/50 bg-blue-500/10 text-blue-400"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800"
            }`}
          >
            <Palette className="h-4 w-4" />
            Solid Color
          </button>

          <button
            type="button"
            onClick={() => setBackgroundType("image")}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm transition ${
              backgroundType === "image"
                ? "border-blue-500/50 bg-blue-500/10 text-blue-400"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800"
            }`}
          >
            <ImagePlus className="h-4 w-4" />
            Image
          </button>
        </div>
      </div>

      {/* Color settings */}
      {backgroundType === "color" && (
        <div className="space-y-3">
          <label className="block text-xs font-medium text-slate-400">
            Background Color
          </label>

          <div className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              className="h-10 w-12 cursor-pointer rounded border-0 bg-transparent"
            />

            <input
              type="text"
              value={backgroundColor}
              onChange={(e) => {
                const value = e.target.value;

                if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
                  setBackgroundColor(value);
                } else if (/^#[0-9A-Fa-f]{0,6}$/.test(value)) {
                  setBackgroundColor(value);
                }
              }}
              className="min-w-0 flex-1 bg-transparent text-sm uppercase text-white outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              "#ffffff",
              "#000000",
              "#e2e8f0",
              "#dbeafe",
              "#dcfce7",
              "#fee2e2",
              "#fef3c7",
              "#64748b",
            ].map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Choose ${color}`}
                onClick={() => setBackgroundColor(color)}
                className={`h-7 w-7 rounded-full border-2 transition ${
                  backgroundColor === color
                    ? "scale-110 border-blue-400"
                    : "border-slate-600 hover:border-white"
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Background image settings */}
      {backgroundType === "image" && (
        <div className="space-y-4">
          <label className="block text-xs font-medium text-slate-400">
            Select Background Image
          </label>

          <input
            ref={backgroundInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];

              if (file) {
                setBackgroundFile(file);
                resetPlacement();
                setError("");
              }
            }}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => backgroundInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-600 bg-slate-900/70 px-4 py-6 text-sm text-slate-400 transition hover:border-blue-500 hover:text-white"
          >
            <ImagePlus className="h-6 w-6" />

            <span>
              {backgroundFile
                ? "Choose another image"
                : "Choose background image"}
            </span>

            <span className="text-xs text-slate-500">
              JPG, PNG or WebP
            </span>
          </button>

          {/* Interactive placement editor */}
          {backgroundPreview && (
            <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/70 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    Background Placement
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    Drag the preview to position the background.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={resetPlacement}
                  className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              {/* Placement preview */}
              <div className="overflow-hidden rounded-lg border border-slate-700 bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%),linear-gradient(-45deg,#1e293b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1e293b_75%),linear-gradient(-45deg,transparent_75%,#1e293b_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0px]">
                <canvas
                  ref={previewCanvasRef}
                  onPointerDown={handlePreviewPointerDown}
                  onPointerMove={handlePreviewPointerMove}
                  onPointerUp={handlePreviewPointerUp}
                  onPointerCancel={handlePreviewPointerUp}
                  className="block max-h-[300px] w-full touch-none object-contain"
                  style={{
                    cursor: "grab",
                    display: "block",
                  }}
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-blue-300">
                <Move className="h-3.5 w-3.5 shrink-0" />
                Drag the image to choose its position.
              </div>

              {/* Placement modes */}
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-400">
                  Image Position
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPlacementMode("fill");
                      setZoom(1);
                      setPosition({ x: 0, y: 0 });
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-xs transition ${
                      placementMode === "fill"
                        ? "border-blue-500/50 bg-blue-500/10 text-blue-400"
                        : "border-slate-700 text-slate-400 hover:bg-slate-800"
                    }`}
                  >
                    <Maximize className="h-4 w-4" />
                    Fill
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPlacementMode("fit");
                      setZoom(1);
                      setPosition({ x: 0, y: 0 });
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-xs transition ${
                      placementMode === "fit"
                        ? "border-blue-500/50 bg-blue-500/10 text-blue-400"
                        : "border-slate-700 text-slate-400 hover:bg-slate-800"
                    }`}
                  >
                    <Minimize className="h-4 w-4" />
                    Fit
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlacementMode("custom")}
                    className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-xs transition ${
                      placementMode === "custom"
                        ? "border-blue-500/50 bg-blue-500/10 text-blue-400"
                        : "border-slate-700 text-slate-400 hover:bg-slate-800"
                    }`}
                  >
                    <Move className="h-4 w-4" />
                    Custom
                  </button>
                </div>
              </div>

              {/* Zoom control */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-400">
                    Background Zoom
                  </label>

                  <span className="text-xs tabular-nums text-blue-400">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <ZoomOut className="h-4 w-4 shrink-0 text-slate-500" />

                  <input
                    type="range"
                    min="0.5"
                    max="3"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => {
                      setZoom(Number(e.target.value));
                      setPlacementMode("custom");
                    }}
                    className="w-full accent-blue-500"
                  />

                  <ZoomIn className="h-4 w-4 shrink-0 text-slate-500" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Selection refinement */}
      <div className="space-y-4 border-t border-slate-700/70 pt-4">
        <h3 className="text-sm font-semibold text-white">
          Selection Refinement
        </h3>

        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span className="text-sm text-slate-300">
            Invert Selection
          </span>

          <input
            type="checkbox"
            checked={invertSelection}
            onChange={(e) => setInvertSelection(e.target.checked)}
            className="h-4 w-4 accent-blue-500"
          />
        </label>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm text-slate-300">
              Edge Softness
            </label>

            <span className="text-xs tabular-nums text-slate-400">
              {edgeSoftness}px
            </span>
          </div>

          <input
            type="range"
            min="0"
            max="8"
            step="1"
            value={edgeSoftness}
            onChange={(e) =>
              setEdgeSoftness(Number(e.target.value))
            }
            className="w-full accent-blue-500"
          />

          <p className="mt-1 text-xs text-slate-500">
            Softens the selection boundary for smoother blending.
          </p>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Apply */}
      <button
        type="button"
        onClick={handleApply}
        disabled={
          processing ||
          (backgroundType === "image" && !backgroundFile)
        }
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {processing ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Processing...
          </>
        ) : (
          <>
            <WandSparkles className="h-4 w-4" />
            Apply Background
          </>
        )}
      </button>
    </div>
  );
}
