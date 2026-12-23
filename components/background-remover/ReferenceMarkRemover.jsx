
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Palette,
  Pipette,
  LoaderCircle,
  Check,
  Info,
  RotateCcw,
  WandSparkles,
  FileImage,
} from "lucide-react";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load image."));
    image.src = src;
  });
}

// Convert the parent's selection mask to the original image dimensions.
function getSelectionData(maskCanvas, width, height) {
  if (!maskCanvas) {
    throw new Error("Please select an area on the image first.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  ctx.drawImage(maskCanvas, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const pixels = imageData.data;

  let selectedCount = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;

      const selected =
        (pixels[index] +
          pixels[index + 1] +
          pixels[index + 2]) /
          3 >=
        128;

      if (!selected) continue;

      selectedCount++;

      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (!selectedCount) {
    throw new Error("Please select the area you want to remove.");
  }

  return {
    canvas,
    imageData,
    pixels,
    selectedCount,
    bounds: { minX, minY, maxX, maxY },
  };
}

// Calculate a representative document colour from pixels
// immediately outside the selected region.
function sampleDocumentColor(sourcePixels, maskPixels, width, height) {
  const samples = [];

  const isSelected = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return false;
    }

    const index = (y * width + x) * 4;

    return (
      (maskPixels[index] +
        maskPixels[index + 1] +
        maskPixels[index + 2]) /
        3 >=
      128
    );
  };

  // Sample unselected neighbours along the selection boundary.
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (!isSelected(x, y)) continue;

      const neighbours = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ];

      for (const [dx, dy] of neighbours) {
        const nx = x + dx;
        const ny = y + dy;

        if (isSelected(nx, ny)) continue;

        const index = (ny * width + nx) * 4;

        if (sourcePixels[index + 3] < 180) continue;

        samples.push([
          sourcePixels[index],
          sourcePixels[index + 1],
          sourcePixels[index + 2],
        ]);
      }
    }
  }

  if (!samples.length) return "#ffffff";

  function median(values) {
    values.sort((a, b) => a - b);

    const middle = Math.floor(values.length / 2);

    return values.length % 2
      ? values[middle]
      : Math.round(
          (values[middle - 1] + values[middle]) / 2
        );
  }

  const r = median(samples.map((p) => p[0]));
  const g = median(samples.map((p) => p[1]));
  const b = median(samples.map((p) => p[2]));

  return (
    "#" +
    [r, g, b]
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("")
  );
}


// Adaptive document background reconstruction.
// Estimates a different background colour for each selected pixel.
function applyAdaptiveDocumentFill(image, selection) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  ctx.drawImage(image, 0, 0);

  const output = ctx.getImageData(0, 0, width, height);
  const outputPixels = output.data;
  const maskPixels = selection.pixels;

  const CELL = 24;
  const MAX_NEIGHBOURS = 8;

  const columns = Math.ceil(width / CELL);
  const buckets = new Map();
  const visited = new Set();
  const samples = [];

  const isSelected = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return false;
    }

    const i = (y * width + x) * 4;

    return (
      (maskPixels[i] +
        maskPixels[i + 1] +
        maskPixels[i + 2]) / 3 >= 128
    );
  };

  // Collect unselected pixels around the selection boundary.
  const { minX, minY, maxX, maxY } = selection.bounds;

  const directions = [
    [-1, 0], [1, 0],
    [0, -1], [0, 1],
    [-1, -1], [1, -1],
    [-1, 1], [1, 1],
  ];

  for (let y = Math.max(1, minY); y <= Math.min(height - 2, maxY); y++) {
    for (let x = Math.max(1, minX); x <= Math.min(width - 2, maxX); x++) {
      if (!isSelected(x, y)) continue;

      for (const [dx, dy] of directions) {
        const nx = x + dx;
        const ny = y + dy;

        if (isSelected(nx, ny)) continue;

        const index = (ny * width + nx) * 4;

        if (outputPixels[index + 3] < 180) continue;
        if (visited.has(index)) continue;

        visited.add(index);

        const sample = {
          x: nx,
          y: ny,
          r: outputPixels[index],
          g: outputPixels[index + 1],
          b: outputPixels[index + 2],
        };

        samples.push(sample);

        const bx = Math.floor(nx / CELL);
        const by = Math.floor(ny / CELL);
        const key = by * columns + bx;

        if (!buckets.has(key)) {
          buckets.set(key, []);
        }

        buckets.get(key).push(sample);
      }
    }
  }

  // Calculate a fallback colour for pixels without nearby samples.
  function median(values) {
    values.sort((a, b) => a - b);

    const middle = Math.floor(values.length / 2);

    return values.length % 2
      ? values[middle]
      : (values[middle - 1] + values[middle]) / 2;
  }

  const fallback = samples.length
    ? {
        r: median(samples.map(p => p.r)),
        g: median(samples.map(p => p.g)),
        b: median(samples.map(p => p.b)),
      }
    : { r: 255, g: 255, b: 255 };

  // Find the closest background samples to a pixel.
  function findNearest(x, y) {
    const nearest = [];

    const bx = Math.floor(x / CELL);
    const by = Math.floor(y / CELL);

    // First search nearby pixels.
    for (let radius = 2; radius <= 4; radius += 2) {
      nearest.length = 0;

      for (let cy = by - radius; cy <= by + radius; cy++) {
        for (let cx = bx - radius; cx <= bx + radius; cx++) {
          if (cx < 0 || cy < 0 || cx >= columns) continue;

          const bucket = buckets.get(cy * columns + cx);
          if (!bucket) continue;

          for (const sample of bucket) {
            const dx = sample.x - x;
            const dy = sample.y - y;
            const distance = dx * dx + dy * dy;

            const maxDistance = radius * CELL;

            if (distance > maxDistance * maxDistance) continue;

            if (nearest.length < MAX_NEIGHBOURS) {
              nearest.push({ sample, distance });
              nearest.sort((a, b) => a.distance - b.distance);
            } else if (distance < nearest[nearest.length - 1].distance) {
              nearest[nearest.length - 1] = { sample, distance };
              nearest.sort((a, b) => a.distance - b.distance);
            }
          }
        }
      }

      if (nearest.length >= 4) break;
    }

    if (!nearest.length) return fallback;

    // Distance-weighted RGB estimation.
    let totalWeight = 0;
    let r = 0;
    let g = 0;
    let b = 0;

    for (const item of nearest) {
      const weight = 1 / (item.distance + 25);

      r += item.sample.r * weight;
      g += item.sample.g * weight;
      b += item.sample.b * weight;

      totalWeight += weight;
    }

    return {
      r: r / totalWeight,
      g: g / totalWeight,
      b: b / totalWeight,
    };
  }

  // Reconstruct only selected pixels.
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const i = (y * width + x) * 4;

      const maskValue =
        (maskPixels[i] +
          maskPixels[i + 1] +
          maskPixels[i + 2]) / 3;

      if (maskValue < 1) continue;

      const background = findNearest(x, y);
      const amount = maskValue / 255;

      outputPixels[i] =
        outputPixels[i] * (1 - amount) +
        background.r * amount;

      outputPixels[i + 1] =
        outputPixels[i + 1] * (1 - amount) +
        background.g * amount;

      outputPixels[i + 2] =
        outputPixels[i + 2] * (1 - amount) +
        background.b * amount;
    }
  }

  ctx.putImageData(output, 0, 0);

  return canvas;
}


// Apply a colour only to the selected pixels.
function applySelectionFill(image, selection, color) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  ctx.drawImage(image, 0, 0);

  const output = ctx.getImageData(0, 0, width, height);
  const outputPixels = output.data;
  const maskPixels = selection.pixels;

  const hex = color.replace("#", "");

  const fillR = parseInt(hex.substring(0, 2), 16);
  const fillG = parseInt(hex.substring(2, 4), 16);
  const fillB = parseInt(hex.substring(4, 6), 16);

  for (let i = 0; i < outputPixels.length; i += 4) {
    const maskValue =
      (maskPixels[i] +
        maskPixels[i + 1] +
        maskPixels[i + 2]) /
      3;

    if (maskValue < 1) continue;

    const amount = maskValue / 255;

    outputPixels[i] =
      outputPixels[i] * (1 - amount) + fillR * amount;

    outputPixels[i + 1] =
      outputPixels[i + 1] * (1 - amount) + fillG * amount;

    outputPixels[i + 2] =
      outputPixels[i + 2] * (1 - amount) + fillB * amount;
  }

  ctx.putImageData(output, 0, 0);

  return canvas;
}

export default function ReferenceMarkRemover({
  imageSrc,
  selectionMaskCanvas,
  selectionCount = 0,
  mode = "text",
  onResult,
  onError,
}) {
  const imageRef = useRef(null);

  const [fillMode, setFillMode] = useState("document");
  const [solidColor, setSolidColor] = useState("#ffffff");
  const [sampledColor, setSampledColor] = useState("#ffffff");

  const [selectedPixels, setSelectedPixels] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState("");

  const toolLabel =
    mode === "logo"
      ? "Logo"
      : mode === "signature"
      ? "Signature"
      : "Text";

  useEffect(() => {
    let cancelled = false;

    imageRef.current = null;
    setStatus("");

    if (!imageSrc) return;

    loadImage(imageSrc)
      .then((image) => {
        if (!cancelled) {
          imageRef.current = image;
        }
      })
      .catch((error) => {
        if (!cancelled) onError?.(error.message);
      });

    return () => {
      cancelled = true;
    };
  }, [imageSrc, onError]);

  // Refresh the sampled colour when the parent selection changes.
  useEffect(() => {
    if (!imageRef.current || !selectionMaskCanvas) {
      setSelectedPixels(0);
      return;
    }

    try {
      const image = imageRef.current;

      const selection = getSelectionData(
        selectionMaskCanvas,
        image.naturalWidth,
        image.naturalHeight
      );

      const sourceCanvas = document.createElement("canvas");
      sourceCanvas.width = image.naturalWidth;
      sourceCanvas.height = image.naturalHeight;

      const sourceCtx = sourceCanvas.getContext("2d", {
        willReadFrequently: true,
      });

      sourceCtx.drawImage(image, 0, 0);

      const sourcePixels = sourceCtx.getImageData(
        0,
        0,
        image.naturalWidth,
        image.naturalHeight
      ).data;

      const color = sampleDocumentColor(
        sourcePixels,
        selection.pixels,
        image.naturalWidth,
        image.naturalHeight
      );

      setSampledColor(color);
      setSelectedPixels(selection.selectedCount);
    } catch {
      setSelectedPixels(0);
    }
  }, [selectionMaskCanvas, selectionCount, imageSrc]);

  const handleApply = async () => {
    if (!imageRef.current) {
      onError?.("Please upload an image first.");
      return;
    }

    setProcessing(true);
    setStatus("Applying background colour...");
    onError?.("");

    try {
      const image = imageRef.current;

      const selection = getSelectionData(
        selectionMaskCanvas,
        image.naturalWidth,
        image.naturalHeight
      );

      const fillColor =
        fillMode === "document"
          ? sampleDocumentColor(
              (() => {
                const source = document.createElement("canvas");
                source.width = image.naturalWidth;
                source.height = image.naturalHeight;

                const sourceCtx = source.getContext("2d", {
                  willReadFrequently: true,
                });

                sourceCtx.drawImage(image, 0, 0);

                return sourceCtx.getImageData(
                  0,
                  0,
                  source.width,
                  source.height
                ).data;
              })(),
              selection.pixels,
              image.naturalWidth,
              image.naturalHeight
            )
          : solidColor;

     const canvas =
  fillMode === "document"
    ? applyAdaptiveDocumentFill(image, selection)
    : applySelectionFill(image, selection, solidColor);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error("Could not export the image."));
          },
          "image/png"
        );
      });

      onResult?.({
        blob,
        fileName: `${mode}-removed.png`,
      });

      setSampledColor(fillColor);
      setStatus("Selected area filled successfully.");
    } catch (error) {
      onError?.(
        error.message || "Could not apply the background colour."
      );
      setStatus("");
    } finally {
      setProcessing(false);
    }
  };

  const reset = () => {
    setStatus("");
    onError?.("");
  };

  return (
    <div className="space-y-4">
      {/* Heading */}
      <div>
        <div className="mb-2 flex items-center gap-2">
          <Palette className="h-4 w-4 text-blue-400" />

          <h4 className="text-xs font-semibold text-white">
            {toolLabel} Removal
          </h4>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          Select the {toolLabel.toLowerCase()} using Brush,
          Rectangle or Lasso on the image canvas. Then choose
          a background colour to cover the selection.
        </p>
      </div>

      {/* Selection status */}
      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">
            Selection status
          </span>

          <span
            className={`text-[10px] font-medium ${
              selectedPixels > 0
                ? "text-emerald-400"
                : "text-amber-400"
            }`}
          >
            {selectedPixels > 0 ? "Area selected" : "No selection"}
          </span>
        </div>

        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
          {selectedPixels > 0
            ? "Your canvas selection will be used as the fill area."
            : "Use one of the selection tools on the main canvas first."}
        </p>
      </div>

      {/* Fill method */}
      <div className="space-y-3 rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div>
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-blue-400" />

            <h5 className="text-xs font-semibold text-white">
              Background Fill Method
            </h5>
          </div>

          <p className="mt-1 text-[10px] text-slate-500">
            Choose the colour that will replace the selected area.
          </p>
        </div>

        {/* Fill choices */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setFillMode("document")}
            disabled={processing}
            className={`rounded-lg border p-3 text-left transition ${
              fillMode === "document"
                ? "border-blue-500 bg-blue-500/10"
                : "border-slate-700 bg-[#0b1220] hover:border-slate-500"
            }`}
          >
            <div className="mb-2 flex items-center gap-2">
              <span
                className="h-5 w-5 rounded-full border border-slate-500"
                style={{ backgroundColor: sampledColor }}
              />

              <span className="text-[11px] font-semibold text-white">
                Document
              </span>
            </div>

            <p className="text-[10px] leading-relaxed text-slate-500">
              Sample the colour around your selection.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFillMode("solid")}
            disabled={processing}
            className={`rounded-lg border p-3 text-left transition ${
              fillMode === "solid"
                ? "border-blue-500 bg-blue-500/10"
                : "border-slate-700 bg-[#0b1220] hover:border-slate-500"
            }`}
          >
            <div className="mb-2 flex items-center gap-2">
              <span
                className="h-5 w-5 rounded-full border border-slate-500"
                style={{ backgroundColor: solidColor }}
              />

              <span className="text-[11px] font-semibold text-white">
                Solid colour
              </span>
            </div>

            <p className="text-[10px] leading-relaxed text-slate-500">
              Choose a custom background colour.
            </p>
          </button>
        </div>

        {/* Colour preview */}
        <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#0b1220] p-3">
          <div className="flex items-center gap-2">
            {fillMode === "document" ? (
              <Pipette className="h-4 w-4 text-blue-400" />
            ) : (
              <Palette className="h-4 w-4 text-blue-400" />
            )}

            <div>
              <p className="text-[11px] font-medium text-slate-200">
                {fillMode === "document"
                  ? "Sampled document colour"
                  : "Selected solid colour"}
              </p>

              <p className="mt-0.5 text-[10px] text-slate-500">
                {(fillMode === "document"
                  ? sampledColor
                  : solidColor
                ).toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {fillMode === "solid" && (
              <input
                type="color"
                value={solidColor}
                onChange={(event) =>
                  setSolidColor(event.target.value)
                }
                disabled={processing}
                aria-label="Choose fill colour"
                className="h-8 w-10 cursor-pointer rounded border border-slate-600 bg-transparent"
              />
            )}

            <span
              className="h-8 w-8 rounded-lg border border-slate-500"
              style={{
                backgroundColor:
                  fillMode === "document"
                    ? sampledColor
                    : solidColor,
              }}
            />
          </div>
        </div>
      </div>

      {/* Apply */}
      <button
        type="button"
        onClick={handleApply}
        disabled={processing || selectedPixels === 0}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {processing ? (
          <LoaderCircle className="h-4 w-4 animate-spin" />
        ) : (
          <WandSparkles className="h-4 w-4" />
        )}

        {fillMode === "document"
          ? "Apply Document Colour"
          : "Apply Solid Colour"}
      </button>

      {/* Status */}
      {status && (
        <div className="flex items-center gap-2 text-[10px] text-emerald-400">
          <Check className="h-3.5 w-3.5" />
          {status}
        </div>
      )}

      {/* Reset status */}
      <button
        type="button"
        onClick={reset}
        disabled={processing}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Clear Status
      </button>

      {/* Limitation */}
      <div className="flex items-start gap-2 rounded-lg bg-[#101827] p-3">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />

        <p className="text-[10px] leading-relaxed text-slate-500">
          Colour filling replaces pixels inside your selection.
          It does not reconstruct hidden text, document texture,
          lines or patterns.
        </p>
      </div>

      <div className="flex items-start gap-2 text-[10px] leading-relaxed text-slate-500">
        <FileImage className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        The original image dimensions are preserved when exporting.
      </div>
    </div>
  );
}
