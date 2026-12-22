
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Upload,
  ScanSearch,
  LoaderCircle,
  Check,
  Info,
  RotateCcw,
  WandSparkles,
  Palette,
  FileImage,
  Pipette,
} from "lucide-react";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load image."));
    image.src = src;
  });
}

function canvasFromImage(image, maxWidth = 480) {
  const scale = Math.min(1, maxWidth / image.naturalWidth);

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas;
}

function grayscale(data, index) {
  return (
    data[index] * 0.299 +
    data[index + 1] * 0.587 +
    data[index + 2] * 0.114
  );
}

function createTemplate(data, width, height, columns = 12, rows = 12) {
  const values = [];

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = Math.min(
        width - 1,
        Math.floor(((column + 0.5) * width) / columns)
      );

      const y = Math.min(
        height - 1,
        Math.floor(((row + 0.5) * height) / rows)
      );

      values.push(grayscale(data, (y * width + x) * 4));
    }
  }

  const mean =
    values.reduce((sum, value) => sum + value, 0) / values.length;

  const centered = values.map((value) => value - mean);

  const energy = Math.sqrt(
    centered.reduce((sum, value) => sum + value * value, 0)
  );

  return {
    values: centered,
    energy,
    columns,
    rows,
  };
}

function compareAt(
  targetData,
  targetWidth,
  targetHeight,
  x,
  y,
  width,
  height,
  template
) {
  const values = [];

  for (let row = 0; row < template.rows; row++) {
    for (let column = 0; column < template.columns; column++) {
      const px = Math.min(
        targetWidth - 1,
        x + Math.floor(((column + 0.5) * width) / template.columns)
      );

      const py = Math.min(
        targetHeight - 1,
        y + Math.floor(((row + 0.5) * height) / template.rows)
      );

      values.push(grayscale(targetData, (py * targetWidth + px) * 4));
    }
  }

  const mean =
    values.reduce((sum, value) => sum + value, 0) / values.length;

  let dot = 0;
  let energy = 0;

  for (let i = 0; i < values.length; i++) {
    const centered = values[i] - mean;

    dot += centered * template.values[i];
    energy += centered * centered;
  }

  const denominator = Math.sqrt(energy) * template.energy;

  if (!denominator) return -1;

  return dot / denominator;
}

async function findReference(targetImage, referenceImage) {
  const targetCanvas = canvasFromImage(targetImage, 480);

  const targetCtx = targetCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  const targetData = targetCtx.getImageData(
    0,
    0,
    targetCanvas.width,
    targetCanvas.height
  ).data;

  const targetScale =
    targetImage.naturalWidth / targetCanvas.width;

  const referenceCanvas = canvasFromImage(referenceImage, 140);

  const referenceCtx = referenceCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  const referenceData = referenceCtx.getImageData(
    0,
    0,
    referenceCanvas.width,
    referenceCanvas.height
  ).data;

  const template = createTemplate(
    referenceData,
    referenceCanvas.width,
    referenceCanvas.height
  );

  let best = null;

  for (const factor of [0.75, 0.9, 1, 1.1, 1.25]) {
    const width = Math.round(referenceCanvas.width * factor);
    const height = Math.round(referenceCanvas.height * factor);

    if (
      width < 12 ||
      height < 12 ||
      width >= targetCanvas.width ||
      height >= targetCanvas.height
    ) {
      continue;
    }

    const step = 2;

    for (
      let y = 0;
      y <= targetCanvas.height - height;
      y += step
    ) {
      for (
        let x = 0;
        x <= targetCanvas.width - width;
        x += step
      ) {
        const score = compareAt(
          targetData,
          targetCanvas.width,
          targetCanvas.height,
          x,
          y,
          width,
          height,
          template
        );

        if (!best || score > best.score) {
          best = { x, y, width, height, score };
        }
      }
    }
  }

  if (!best) return null;

  return {
    x: Math.round(best.x * targetScale),
    y: Math.round(best.y * targetScale),
    width: Math.round(best.width * targetScale),
    height: Math.round(best.height * targetScale),
    score: best.score,
  };
}

// Get the median colour from pixels surrounding the detected region.
function getDocumentBackgroundColor(image, match) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  ctx.drawImage(image, 0, 0, width, height);

  const pixels = ctx.getImageData(0, 0, width, height).data;

  const x = Math.max(0, Math.floor(match.x));
  const y = Math.max(0, Math.floor(match.y));

  const right = Math.min(
    width,
    Math.ceil(match.x + match.width)
  );

  const bottom = Math.min(
    height,
    Math.ceil(match.y + match.height)
  );

  const band = Math.max(
    3,
    Math.min(
      12,
      Math.round(Math.min(match.width, match.height) * 0.06)
    )
  );

  const samples = [];

  function addPixel(px, py) {
    if (
      px < 0 ||
      py < 0 ||
      px >= width ||
      py >= height
    ) {
      return;
    }

    const index = (py * width + px) * 4;

    if (pixels[index + 3] < 180) return;

    samples.push([
      pixels[index],
      pixels[index + 1],
      pixels[index + 2],
    ]);
  }

  // Top and bottom border sampling.
  for (let offset = 1; offset <= band; offset++) {
    for (let px = x; px < right; px += 2) {
      addPixel(px, y - offset);
      addPixel(px, bottom - 1 + offset);
    }
  }

  // Left and right border sampling.
  for (let offset = 1; offset <= band; offset++) {
    for (let py = y; py < bottom; py += 2) {
      addPixel(x - offset, py);
      addPixel(right - 1 + offset, py);
    }
  }

  if (!samples.length) {
    return "#ffffff";
  }

  function median(values) {
    const sorted = [...values].sort((a, b) => a - b);

    const middle = Math.floor(sorted.length / 2);

    return sorted.length % 2
      ? sorted[middle]
      : Math.round(
          (sorted[middle - 1] + sorted[middle]) / 2
        );
  }

  const r = median(samples.map((pixel) => pixel[0]));
  const g = median(samples.map((pixel) => pixel[1]));
  const b = median(samples.map((pixel) => pixel[2]));

  return (
    "#" +
    [r, g, b]
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("")
  );
}

// Replace the detected region with a sampled or manually selected colour.
function removeByBackgroundFill(image, match, options = {}) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;

  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  ctx.drawImage(image, 0, 0);

  const x = Math.max(0, Math.floor(match.x));
  const y = Math.max(0, Math.floor(match.y));

  const right = Math.min(
    width,
    Math.ceil(match.x + match.width)
  );

  const bottom = Math.min(
    height,
    Math.ceil(match.y + match.height)
  );

  if (right <= x || bottom <= y) {
    throw new Error("Invalid detected region.");
  }

  const fillColor =
    options.mode === "solid"
      ? options.color || "#ffffff"
      : getDocumentBackgroundColor(image, match);

  ctx.fillStyle = fillColor;

  ctx.fillRect(
    x,
    y,
    right - x,
    bottom - y
  );

  return {
    canvas,
    fillColor,
  };
}

export default function ReferenceMarkRemover({
  imageSrc,
  mode = "text",
  onResult,
  onError,
}) {
  const targetRef = useRef(null);
  const referenceRef = useRef(null);
  const referenceUrlRef = useRef("");

  const [referenceName, setReferenceName] = useState("");
  const [referenceReady, setReferenceReady] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [match, setMatch] = useState(null);

  const [status, setStatus] = useState("");
  const [threshold, setThreshold] = useState(0.78);

  const [fillMode, setFillMode] = useState("document");
  const [solidColor, setSolidColor] = useState("#ffffff");
  const [sampledColor, setSampledColor] = useState("#ffffff");

  const toolLabel =
    mode === "signature"
      ? "Signature"
      : mode === "logo"
      ? "Logo"
      : "Text";

  useEffect(() => {
    let cancelled = false;

    targetRef.current = null;
    setMatch(null);
    setStatus("");

    if (!imageSrc) return;

    loadImage(imageSrc)
      .then((image) => {
        if (!cancelled) {
          targetRef.current = image;
        }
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

  useEffect(() => {
    return () => {
      if (referenceUrlRef.current) {
        URL.revokeObjectURL(referenceUrlRef.current);
      }
    };
  }, []);

  const uploadReference = async (event) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      onError?.("Please upload a valid reference image.");
      return;
    }

    if (referenceUrlRef.current) {
      URL.revokeObjectURL(referenceUrlRef.current);
    }

    const url = URL.createObjectURL(file);

    referenceUrlRef.current = url;

    setReferenceReady(false);
    setReferenceName("");
    setMatch(null);
    setStatus("");

    try {
      const image = await loadImage(url);

      referenceRef.current = image;

      setReferenceName(file.name);
      setReferenceReady(true);

      onError?.("");
    } catch (error) {
      onError?.(error.message);
    }
  };

  const handleFindMatch = async () => {
    if (!targetRef.current || !referenceRef.current) {
      onError?.(
        "Upload both the target image and reference image first."
      );

      return;
    }

    setProcessing(true);
    setMatch(null);
    setStatus("Searching for the reference...");

    onError?.("");

    try {
      await new Promise((resolve) => setTimeout(resolve, 30));

      const result = await findReference(
        targetRef.current,
        referenceRef.current
      );

      if (!result || result.score < threshold) {
        setStatus("");

        onError?.(
          "No reliable matching region was found. Try a tighter reference crop with better visual similarity."
        );

        return;
      }

      const documentColor = getDocumentBackgroundColor(
        targetRef.current,
        result
      );

      setSampledColor(documentColor);
      setMatch(result);

      setStatus(
        `Possible match found (${Math.round(result.score * 100)}% similarity).`
      );
    } catch (error) {
      onError?.(
        error.message || "Reference matching failed."
      );

      setStatus("");
    } finally {
      setProcessing(false);
    }
  };

  const handleRemove = async () => {
    if (!match || !targetRef.current) return;

    setProcessing(true);
    setStatus("Applying background colour...");

    onError?.("");

    try {
      const { canvas, fillColor } = removeByBackgroundFill(
        targetRef.current,
        match,
        {
          mode: fillMode,
          color: solidColor,
        }
      );

      setSampledColor(fillColor);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(
                new Error("Could not export the processed image.")
              );
            }
          },
          "image/png"
        );
      });

      onResult?.({
        blob,
        fileName: `${mode}-removed.png`,
      });

      setStatus("Background colour applied successfully.");
    } catch (error) {
      onError?.(
        error.message || "Could not process the detected region."
      );

      setStatus("");
    } finally {
      setProcessing(false);
    }
  };

  const reset = () => {
    setMatch(null);
    setStatus("");
    onError?.("");
  };

  return (
    <div className="space-y-4">
      {/* Heading */}
      <div>
        <div className="mb-2 flex items-center gap-2">
          <ScanSearch className="h-4 w-4 text-blue-400" />

          <h4 className="text-xs font-semibold text-white">
            Reference-based {toolLabel} Removal
          </h4>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          Upload a reference crop of the mark you want to find
          in the target image.
        </p>
      </div>

      {/* Reference upload */}
      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <label className="mb-2 block text-xs font-medium text-slate-300">
          Source reference image
        </label>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-600 bg-[#0b1220] px-3 py-4 text-xs text-slate-300 transition hover:border-blue-500 hover:text-blue-300">
          <Upload className="h-4 w-4" />

          {referenceName
            ? "Choose another reference"
            : "Upload reference image"}

          <input
            type="file"
            accept="image/*"
            onChange={uploadReference}
            disabled={processing}
            className="hidden"
          />
        </label>

        {referenceName && (
          <p className="mt-2 truncate text-[10px] text-emerald-400">
            {referenceName}
          </p>
        )}
      </div>

      {/* Instructions */}
      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />

          <p className="text-[10px] leading-relaxed text-slate-500">
            For best results, use a tightly cropped reference
            image. This matcher works best when the reference
            and target contain visually similar pixels.
          </p>
        </div>
      </div>

      {/* Confidence */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-medium text-slate-300">
            Match confidence threshold
          </label>

          <span className="text-xs tabular-nums text-blue-400">
            {Math.round(threshold * 100)}%
          </span>
        </div>

        <input
          type="range"
          min="0.65"
          max="0.95"
          step="0.01"
          value={threshold}
          onChange={(event) => {
            setThreshold(Number(event.target.value));
            setMatch(null);
            setStatus("");
          }}
          disabled={processing}
          className="w-full accent-blue-500"
        />

        <p className="mt-1 text-[10px] text-slate-500">
          Higher thresholds reduce uncertain matches but may
          miss valid ones.
        </p>
      </div>

      {/* Find match */}
      <button
        type="button"
        onClick={handleFindMatch}
        disabled={!referenceReady || processing}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-500/10 px-4 py-3 text-xs font-semibold text-blue-300 transition hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {processing ? (
          <LoaderCircle className="h-4 w-4 animate-spin" />
        ) : (
          <ScanSearch className="h-4 w-4" />
        )}

        Find Matching Mark
      </button>

      {/* Match result and removal options */}
      {match && (
        <div className="space-y-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <Check className="h-4 w-4" />

            Possible matching region found
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
            <p>X: {match.x}px</p>
            <p>Y: {match.y}px</p>
            <p>Width: {match.width}px</p>
            <p>Height: {match.height}px</p>
          </div>

          <p className="text-[10px] leading-relaxed text-slate-500">
            Check that the detected region covers only the
            unwanted mark before removing it.
          </p>

          {/* Background fill controls */}
          <div className="space-y-3 rounded-lg border border-slate-700 bg-[#101827] p-3">
            <div>
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-blue-400" />

                <h5 className="text-xs font-semibold text-white">
                  Background Fill Method
                </h5>
              </div>

              <p className="mt-1 text-[10px] text-slate-500">
                Select the colour used to cover the detected mark.
              </p>
            </div>

            {/* Fill method selection */}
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
                  Automatically sample surrounding colour.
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
                  Choose your own background colour.
                </p>
              </button>
            </div>

            {/* Selected colour preview */}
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
                      ? "Sampled colour"
                      : "Selected colour"}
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
                    aria-label="Choose solid fill colour"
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

          {/* Remove button */}
          <button
            type="button"
            onClick={handleRemove}
            disabled={processing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {processing ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <WandSparkles className="h-4 w-4" />
            )}

            {fillMode === "document"
              ? "Apply Document Colour & Remove"
              : "Apply Solid Colour & Remove"}
          </button>
        </div>
      )}

      {/* Status */}
      {status && (
        <div className="flex items-center gap-2 text-[10px] text-emerald-400">
          {processing ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}

          {status}
        </div>
      )}

      {/* Reset */}
      <button
        type="button"
        onClick={reset}
        disabled={processing}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
      >
        <RotateCcw className="h-3.5 w-3.5" />

        Reset Detection
      </button>

      {/* Limitation note */}
      <div className="flex items-start gap-2 rounded-lg bg-[#101827] p-3">
        <FileImage className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />

        <p className="text-[10px] leading-relaxed text-slate-500">
          Colour filling covers the detected region but does not
          reconstruct hidden text, document texture, lines or patterns.
        </p>
      </div>
    </div>
  );
}
