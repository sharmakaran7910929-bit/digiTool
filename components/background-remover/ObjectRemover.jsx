"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  Eraser,
  Palette,
  ImagePlus,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Move,
  X,
  Check,
  LoaderCircle,
  Info,
  Maximize2,
  WandSparkles,
} from "lucide-react";

// Load an image into the browser.
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () => {
      reject(new Error("Could not load the image."));
    };

    image.src = src;
  });
}

// Calculate how the replacement image should cover the original canvas.
function getImagePlacement(image, width, height, zoom, offset) {
  const baseScale = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight
  );

  const scale = baseScale * zoom;

  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;

  return {
    x: (width - drawWidth) / 2 + offset.x,
    y: (height - drawHeight) / 2 + offset.y,
    width: drawWidth,
    height: drawHeight,
  };
}

// Draw a translucent selection and its boundary over the replacement image.
function drawSelectionOverlay(ctx, maskCanvas, width, height) {
  if (
    !maskCanvas ||
    maskCanvas.width !== width ||
    maskCanvas.height !== height
  ) {
    return;
  }

  const maskContext = maskCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!maskContext) return;

  const maskData = maskContext.getImageData(
    0,
    0,
    width,
    height
  ).data;

  const overlayCanvas = document.createElement("canvas");

  overlayCanvas.width = width;
  overlayCanvas.height = height;

  const overlayContext = overlayCanvas.getContext("2d");

  if (!overlayContext) return;

  // Create a translucent blue selection overlay.
  overlayContext.fillStyle = "rgba(37, 99, 235, 0.28)";
  overlayContext.fillRect(0, 0, width, height);

  overlayContext.globalCompositeOperation = "destination-in";
const alphaMask = createAlphaMask(maskCanvas);

overlayContext.drawImage(alphaMask, 0, 0);
  ctx.drawImage(overlayCanvas, 0, 0);

  // Identify the outer edge of the selected region.
  const edgeCanvas = document.createElement("canvas");

  edgeCanvas.width = width;
  edgeCanvas.height = height;

  const edgeContext = edgeCanvas.getContext("2d");

  if (!edgeContext) return;

  const edgeImageData = edgeContext.createImageData(
    width,
    height
  );

  const edgeData = edgeImageData.data;

  const isSelected = (x, y) => {
    if (
      x < 0 ||
      y < 0 ||
      x >= width ||
      y >= height
    ) {
      return false;
    }

    const index = (y * width + x) * 4;

    return (
      maskData[index] > 10 ||
      maskData[index + 1] > 10 ||
      maskData[index + 2] > 10
    );
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isSelected(x, y)) continue;

      const isBoundary =
        !isSelected(x - 1, y) ||
        !isSelected(x + 1, y) ||
        !isSelected(x, y - 1) ||
        !isSelected(x, y + 1);

      if (isBoundary) {
        const index = (y * width + x) * 4;

        edgeData[index] = 255;
        edgeData[index + 1] = 190;
        edgeData[index + 2] = 40;
        edgeData[index + 3] = 255;
      }
    }
  }

  edgeContext.putImageData(edgeImageData, 0, 0);

  ctx.drawImage(edgeCanvas, 0, 0);
}

// Check whether the selection mask contains any selected pixels.
function hasSelection(maskCanvas) {
  if (!maskCanvas) return false;

  const context = maskCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!context) return false;

  const { width, height } = maskCanvas;

  const data = context.getImageData(
    0,
    0,
    width,
    height
  ).data;

  for (let i = 0; i < data.length; i += 4) {
    if (
      data[i] > 10 ||
      data[i + 1] > 10 ||
      data[i + 2] > 10
    ) {
      return true;
    }
  }

  return false;
}

function createAlphaMask(maskCanvas, softness = 0) {
  const canvas = document.createElement("canvas");

  canvas.width = maskCanvas.width;
  canvas.height = maskCanvas.height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!ctx) {
    throw new Error("Could not create the selection mask.");
  }

  // Apply blur to soften the selection boundary.
  if (softness > 0) {
    ctx.filter = `blur(${softness}px)`;
  }

  ctx.drawImage(maskCanvas, 0, 0);

  ctx.filter = "none";

  const imageData = ctx.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  );

  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const brightness = Math.max(
      data[i],
      data[i + 1],
      data[i + 2]
    );

    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
    data[i + 3] = brightness;
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
}

export default function ObjectRemover({
  imageSrc,
  selectionMaskCanvas,
  selectionHistory = [],
  onResult,
  onError,
  selectionCount = 0,
}) {
  const previewCanvasRef = useRef(null);
  const originalImageRef = useRef(null);
  const replacementImageRef = useRef(null);
  const dragStartRef = useRef(null);

  const [mode, setMode] = useState("color");
  const [replacementColor, setReplacementColor] = useState("#ffffff");

  const [originalReady, setOriginalReady] = useState(false);

  const [replacementUrl, setReplacementUrl] = useState("");
  const [replacementReady, setReplacementReady] = useState(false);
  const [replacementName, setReplacementName] = useState("");

  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState("");
  const [edgeSoftness, setEdgeSoftness] = useState(0);

  // Load the original image.
  useEffect(() => {
    let cancelled = false;

    setOriginalReady(false);
    originalImageRef.current = null;

    if (!imageSrc) return;

    loadImage(imageSrc)
      .then((image) => {
        if (cancelled) return;

        originalImageRef.current = image;
        setOriginalReady(true);
      })
      .catch((error) => {
        if (!cancelled) {
          onError?.(error.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [imageSrc, onError]);

  // Load the second image and release its object URL when replaced.
  useEffect(() => {
    let cancelled = false;

    setReplacementReady(false);
    replacementImageRef.current = null;

    if (!replacementUrl) return;

    loadImage(replacementUrl)
      .then((image) => {
        if (cancelled) return;

        replacementImageRef.current = image;
        setReplacementReady(true);

        setZoom(1);
        setOffset({ x: 0, y: 0 });
      })
      .catch((error) => {
        if (!cancelled) {
          onError?.(error.message);
        }
      });

    return () => {
      cancelled = true;
      URL.revokeObjectURL(replacementUrl);
    };
  }, [replacementUrl, onError]);

  // Draw the replacement image and fixed selection boundary in the workspace.
  const drawPreview = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const original = originalImageRef.current;
    const replacement = replacementImageRef.current;

    if (
      !canvas ||
      !original ||
      !replacement ||
      !selectionMaskCanvas
    ) {
      return;
    }

    const width = original.naturalWidth;
    const height = original.naturalHeight;

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    const placement = getImagePlacement(
      replacement,
      width,
      height,
      zoom,
      offset
    );

    ctx.drawImage(
      replacement,
      placement.x,
      placement.y,
      placement.width,
      placement.height
    );

    drawSelectionOverlay(
      ctx,
      selectionMaskCanvas,
      width,
      height
    );
  }, [
    selectionMaskCanvas,
    selectionHistory,
    zoom,
    offset,
    replacementReady,
    originalReady,
  ]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview, workspaceOpen]);

  // Upload the replacement image.
  const handleReplacementUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      onError?.("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    const url = URL.createObjectURL(file);

    setReplacementName(file.name);
    setReplacementUrl(url);
    setWorkspaceOpen(false);
    setStatus("");

    event.target.value = "";
  };

  // Reset the replacement image positioning.
  const resetPlacement = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  // Drag the replacement image without moving the selection.
  const handlePointerDown = (event) => {
    if (!replacementReady) return;

    const canvas = previewCanvasRef.current;

    if (!canvas) return;

    event.currentTarget.setPointerCapture(event.pointerId);

    dragStartRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      displayWidth: canvas.getBoundingClientRect().width,
      displayHeight: canvas.getBoundingClientRect().height,
    };
  };

  const handlePointerMove = (event) => {
    if (!dragStartRef.current) return;

    const start = dragStartRef.current;

    const scaleX = start.canvasWidth / start.displayWidth;
    const scaleY = start.canvasHeight / start.displayHeight;

    const dx =
      (event.clientX - start.pointerX) * scaleX;

    const dy =
      (event.clientY - start.pointerY) * scaleY;

    setOffset({
      x: start.offsetX + dx,
      y: start.offsetY + dy,
    });
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  // Create the final image using the original image dimensions.
  const handleApplyReplacement = async () => {
    const original = originalImageRef.current;

    if (!original || !selectionMaskCanvas) {
      onError?.(
        "Please upload an image and select the object first."
      );
      return;
    }

    if (processing) return;

    setProcessing(true);
    setStatus("Preparing replacement...");
    onError?.("");

    try {
      const width = original.naturalWidth;
      const height = original.naturalHeight;

      if (
        selectionMaskCanvas.width !== width ||
        selectionMaskCanvas.height !== height
      ) {
        throw new Error(
          "Selection dimensions do not match the original image. Please reload the image."
        );
      }

      if (!hasSelection(selectionMaskCanvas)) {
        throw new Error(
          "Please select the area you want to replace first."
        );
      }

      if (mode === "image" && !replacementImageRef.current) {
        throw new Error(
          "Please upload a replacement image first."
        );
      }

      setStatus("Applying replacement to selected area...");

      // Create a canvas for the replacement.
      const replacementCanvas = document.createElement("canvas");

      replacementCanvas.width = width;
      replacementCanvas.height = height;

      const replacementContext = replacementCanvas.getContext("2d");

      if (!replacementContext) {
        throw new Error("Could not prepare the replacement canvas.");
      }

      if (mode === "color") {
        replacementContext.fillStyle = replacementColor;

        replacementContext.fillRect(
          0,
          0,
          width,
          height
        );
      } else {
        const replacement = replacementImageRef.current;

        const placement = getImagePlacement(
          replacement,
          width,
          height,
          zoom,
          offset
        );

        replacementContext.drawImage(
          replacement,
          placement.x,
          placement.y,
          placement.width,
          placement.height
        );
      }

      // Keep replacement pixels only inside the selected mask.
      replacementContext.globalCompositeOperation = "destination-in";

     const alphaMask = createAlphaMask(
  selectionMaskCanvas,
  edgeSoftness
);

replacementContext.drawImage(alphaMask, 0, 0);

      replacementContext.globalCompositeOperation = "source-over";

      // Draw the original image first, then the clipped replacement.
      const outputCanvas = document.createElement("canvas");

      outputCanvas.width = width;
      outputCanvas.height = height;

      const outputContext = outputCanvas.getContext("2d");

      if (!outputContext) {
        throw new Error("Could not create the final image.");
      }

      outputContext.drawImage(original, 0, 0);

      outputContext.drawImage(
        replacementCanvas,
        0,
        0
      );

      setStatus("Generating final image...");

      const blob = await new Promise((resolve, reject) => {
        outputCanvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(
                new Error("Could not export the final image.")
              );
            }
          },
          "image/png"
        );
      });

      onResult?.({
        blob,
        fileName: "object-replaced.png",
      });

      setStatus("Replacement completed.");
      setWorkspaceOpen(false);
    } catch (error) {
      console.error("Object replacement error:", error);

      onError?.(
        error?.message ||
          "Something went wrong while replacing the selected area."
      );

      setStatus("");
    } finally {
      setProcessing(false);
    }
  };

  const canApply =
    originalReady &&
    selectionMaskCanvas &&
    !processing &&
    (mode === "color" || replacementReady);

  return (
    <>
      <div className="space-y-4">

        {/* TOOL INTRODUCTION */}

        <div>
          <div className="mb-2 flex items-center gap-2">
            <Eraser className="h-4 w-4 text-blue-400" />

            <h4 className="text-xs font-semibold text-white">
              Object Replacement
            </h4>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            Select an area on your image, then replace it with
            a solid colour or content from another image.
          </p>
        </div>

        {/* REPLACEMENT MODE */}

        <div>
          <label className="mb-2 block text-xs font-medium text-slate-300">
            Replacement Type
          </label>

          <div className="grid grid-cols-2 gap-2">

            <button
              type="button"
              onClick={() => setMode("color")}
              disabled={processing}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-xs transition ${
                mode === "color"
                  ? "border-blue-500 bg-blue-500/10 text-blue-300"
                  : "border-slate-700 bg-[#101827] text-slate-400 hover:border-slate-500"
              }`}
            >
              <Palette className="h-4 w-4" />
              Solid Colour
            </button>

            <button
              type="button"
              onClick={() => setMode("image")}
              disabled={processing}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-xs transition ${
                mode === "image"
                  ? "border-blue-500 bg-blue-500/10 text-blue-300"
                  : "border-slate-700 bg-[#101827] text-slate-400 hover:border-slate-500"
              }`}
            >
              <ImagePlus className="h-4 w-4" />
              Another Image
            </button>

          </div>
        </div>

        {/* SOLID COLOUR SETTINGS */}

        {mode === "color" && (
          <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
            <label className="mb-2 block text-xs font-medium text-slate-300">
              Replacement Colour
            </label>

            <div className="flex items-center gap-3">
              <input
                type="color"
                value={replacementColor}
                onChange={(event) =>
                  setReplacementColor(event.target.value)
                }
                disabled={processing}
                className="h-10 w-12 cursor-pointer rounded border-0 bg-transparent"
              />

              <input
                type="text"
                value={replacementColor}
                onChange={(event) =>
                  setReplacementColor(event.target.value)
                }
                disabled={processing}
                maxLength={7}
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2 text-xs uppercase text-white outline-none focus:border-blue-500"
              />
            </div>

            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
              The chosen colour will appear only inside the selected area.
            </p>
          </div>
        )}

        {/* EDGE SOFTNESS */}

<div className="rounded-xl border border-slate-700 bg-[#101827] p-3">

  <div className="mb-3 flex items-center justify-between">
    <label className="text-xs font-medium text-slate-300">
      Edge Softness
    </label>

    <span className="rounded-md bg-blue-500/10 px-2 py-1 text-[10px] font-medium text-blue-300">
      {edgeSoftness}px
    </span>
  </div>

  <input
    type="range"
    min="0"
    max="30"
    step="1"
    value={edgeSoftness}
    onChange={(event) =>
      setEdgeSoftness(Number(event.target.value))
    }
    disabled={processing}
    className="w-full cursor-pointer accent-blue-500"
  />

  <div className="mt-2 flex justify-between text-[10px] text-slate-500">
    <span>Sharp edges</span>
    <span>Soft edges</span>
  </div>

  <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
    Gradually blends the replacement around the selection boundary.
    Higher values create a smoother transition.
  </p>

</div>

        {/* IMAGE REPLACEMENT SETTINGS */}

        {mode === "image" && (
          <div className="space-y-3 rounded-xl border border-slate-700 bg-[#101827] p-3">

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Replacement Image
              </label>

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-600 bg-[#0b1220] px-3 py-4 text-xs text-slate-300 transition hover:border-blue-500 hover:text-blue-300">
                <Upload className="h-4 w-4" />

                {replacementName
                  ? "Choose another image"
                  : "Upload replacement image"}

                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReplacementUpload}
                  disabled={processing}
                  className="hidden"
                />
              </label>

              {replacementName && (
                <p className="mt-2 truncate text-[10px] text-emerald-400">
                  {replacementName}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setWorkspaceOpen(true)}
              disabled={!replacementReady || processing}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2.5 text-xs font-medium text-blue-300 transition hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Maximize2 className="h-4 w-4" />
              Adjust Image Placement
            </button>

            <p className="text-[10px] leading-relaxed text-slate-500">
              Move and zoom the replacement image underneath your
              fixed selection boundary.
            </p>
          </div>
        )}

        {/* SELECTION STATUS */}

        <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />

            <div>
              <p className="text-xs font-medium text-slate-200">
                Original selection
              </p>

              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                Select the area using Brush, Rectangle or Lasso.
                Your selection boundary will remain fixed while
                adjusting the replacement.
              </p>

              {selectionCount > 0 && (
                <p className="mt-2 text-[10px] text-blue-400">
                  {selectionCount} selection action
                  {selectionCount === 1 ? "" : "s"} recorded
                </p>
              )}
            </div>
          </div>
        </div>

        {/* PROCESSING STATUS */}

        {status && (
          <div className="flex items-center gap-2 text-[10px] text-emerald-400">
            {processing ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}

            <span>{status}</span>
          </div>
        )}

        {/* APPLY BUTTON */}

        <button
          type="button"
          onClick={handleApplyReplacement}
          disabled={!canApply}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-blue-600/10 transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {processing ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Applying Replacement...
            </>
          ) : (
            <>
              <WandSparkles className="h-4 w-4" />
              Apply Replacement
            </>
          )}
        </button>

      </div>

      {/* EXPANDED IMAGE EDITING WORKSPACE */}

      {workspaceOpen && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#080d18]">

          {/* WORKSPACE HEADER */}

          <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10">
                <Move className="h-4 w-4 text-blue-400" />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white">
                  Adjust Replacement Image
                </h3>

                <p className="text-[10px] text-slate-500">
                  Drag the image to reposition it. The selection stays fixed.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setWorkspaceOpen(false)}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              aria-label="Close editing workspace"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* WORKSPACE CANVAS */}

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-3 sm:p-6">

            <div className="w-full max-w-5xl">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400">
                  <span className="text-blue-400">Blue:</span> Selected area
                  <span className="ml-3 text-amber-400">Yellow:</span> Selection boundary
                </span>

                <span className="text-[10px] tabular-nums text-slate-400">
                  {Math.round(zoom * 100)}% zoom
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-700 bg-[#101827] shadow-2xl">
                <canvas
                  ref={previewCanvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onLostPointerCapture={handlePointerUp}
                  className="block h-auto max-h-[68vh] w-full touch-none object-contain"
                  style={{
                    cursor: replacementReady ? "grab" : "default",
                  }}
                />
              </div>

              <p className="mt-2 text-center text-[10px] text-slate-500">
                Drag anywhere on the image to reposition the replacement.
              </p>
            </div>
          </div>

          {/* WORKSPACE CONTROLS */}

          <div className="shrink-0 border-t border-slate-800 bg-[#0c1320] px-4 py-4 sm:px-6">

            <div className="mx-auto flex max-w-5xl flex-col gap-4">

              <div className="flex flex-wrap items-center gap-4">

                <div className="flex items-center gap-2">
                  <ZoomOut className="h-4 w-4 text-slate-400" />

                  <input
                    type="range"
                    min="0.5"
                    max="3"
                    step="0.05"
                    value={zoom}
                    onChange={(event) =>
                      setZoom(Number(event.target.value))
                    }
                    className="w-36 accent-blue-500 sm:w-52"
                  />

                  <ZoomIn className="h-4 w-4 text-slate-400" />
                </div>

                <button
                  type="button"
                  onClick={resetPlacement}
                  className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 transition hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Position
                </button>

              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">

                <p className="text-[10px] text-slate-500">
                  Only the selected region will be replaced in the final image.
                </p>

                <button
                  type="button"
                  onClick={() => setWorkspaceOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
                >
                  Done Adjusting
                </button>

              </div>

            </div>
          </div>

        </div>
      )}
    </>
  );
}