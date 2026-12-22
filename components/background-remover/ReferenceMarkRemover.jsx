
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Upload,
  ScanSearch,
  Eraser,
  ImagePlus,
  LoaderCircle,
  Check,
  AlertCircle,
  Info,
  RotateCcw,
  WandSparkles,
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

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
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

// Sample the reference at a regular grid.
function createTemplate(data, width, height, columns = 12, rows = 12) {
  const values = [];

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = Math.min(width - 1, Math.floor((column + 0.5) * width / columns));
      const y = Math.min(height - 1, Math.floor((row + 0.5) * height / rows));

      values.push(grayscale(data, (y * width + x) * 4));
    }
  }

  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const centered = values.map((value) => value - mean);
  const energy = Math.sqrt(centered.reduce((sum, value) => sum + value * value, 0));

  return { values: centered, energy, columns, rows };
}

// Compare a reference crop with a target crop using normalized correlation.
function compareAt(targetData, targetWidth, x, y, width, height, template) {
  const values = [];

  for (let row = 0; row < template.rows; row++) {
    for (let column = 0; column < template.columns; column++) {
      const px = Math.min(
        targetWidth - 1,
        x + Math.floor((column + 0.5) * width / template.columns)
      );

      const py = y + Math.floor((row + 0.5) * height / template.rows);

      values.push(grayscale(targetData, (py * targetWidth + px) * 4));
    }
  }

  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;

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
    0, 0, targetCanvas.width, targetCanvas.height
  ).data;

  const targetScale = targetImage.naturalWidth / targetCanvas.width;

  const referenceCanvas = canvasFromImage(referenceImage, 140);
  const referenceCtx = referenceCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  const referenceData = referenceCtx.getImageData(
    0, 0, referenceCanvas.width, referenceCanvas.height
  ).data;

  let best = null;

  // Test a small range of reference sizes.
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

    const template = createTemplate(
      referenceData,
      referenceCanvas.width,
      referenceCanvas.height
    );

    const step = 2;

    for (let y = 0; y <= targetCanvas.height - height; y += step) {
      for (let x = 0; x <= targetCanvas.width - width; x += step) {
        const score = compareAt(
          targetData,
          targetCanvas.width,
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

  if (!best) {
    return null;
  }

  return {
    x: Math.round(best.x * targetScale),
    y: Math.round(best.y * targetScale),
    width: Math.round(best.width * targetScale),
    height: Math.round(best.height * targetScale),
    score: best.score,
  };
}

// First background-matching method:
// interpolate pixels between the left and right edges of the detected region.
function removeByLocalInterpolation(image, match) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  const left = Math.max(0, match.x);
  const top = Math.max(0, match.y);
  const right = Math.min(canvas.width, match.x + match.width);
  const bottom = Math.min(canvas.height, match.y + match.height);

  const width = right - left;

  if (width < 2 || bottom <= top) {
    throw new Error("The detected region is too small to process.");
  }

  for (let y = top; y < bottom; y++) {
    const leftX = Math.max(0, left - 2);
    const rightX = Math.min(canvas.width - 1, right + 1);

    const leftIndex = (y * canvas.width + leftX) * 4;
    const rightIndex = (y * canvas.width + rightX) * 4;

    for (let x = left; x < right; x++) {
      const amount = (x - left + 1) / (width + 1);
      const index = (y * canvas.width + x) * 4;

      for (let channel = 0; channel < 3; channel++) {
        data[index + channel] =
          data[leftIndex + channel] * (1 - amount) +
          data[rightIndex + channel] * amount;
      }

      data[index + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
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

  useEffect(() => {
    let cancelled = false;

    targetRef.current = null;
    setMatch(null);

    if (!imageSrc) return;

    loadImage(imageSrc)
      .then((image) => {
        if (!cancelled) targetRef.current = image;
      })
      .catch((error) => {
        if (!cancelled) onError?.(error.message);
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
      onError?.("Upload both the target image and reference image first.");
      return;
    }

    setProcessing(true);
    setMatch(null);
    setStatus("Searching for the reference...");
    onError?.("");

    try {
      // Yield once so the interface can update before matching.
      await new Promise((resolve) => setTimeout(resolve, 30));

      const result = await findReference(
        targetRef.current,
        referenceRef.current
      );

      if (!result || result.score < threshold) {
        setStatus("");
        onError?.("No reliable matching region was found. Try a tighter reference crop with better visual similarity.");
        return;
      }

      setMatch(result);
      setStatus(`Possible match found (${Math.round(result.score * 100)}% similarity).`);
    } catch (error) {
      onError?.(error.message || "Reference matching failed.");
      setStatus("");
    } finally {
      setProcessing(false);
    }
  };

  const handleRemove = async () => {
    if (!match || !targetRef.current) return;

    setProcessing(true);
    setStatus("Matching the surrounding background...");
    onError?.("");

    try {
      const canvas = removeByLocalInterpolation(targetRef.current, match);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => result ? resolve(result) : reject(
            new Error("Could not export the processed image.")
          ),
          "image/png"
        );
      });

      onResult?.({
        blob,
        fileName: `${mode}-removed.png`,
      });

      setStatus("Background matching completed.");
    } catch (error) {
      onError?.(error.message || "Could not process the detected region.");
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
      <div>
        <div className="mb-2 flex items-center gap-2">
          <ScanSearch className="h-4 w-4 text-blue-400" />
          <h4 className="text-xs font-semibold text-white">
            Reference-based {mode === "signature" ? "Signature" : "Text"} Removal
          </h4>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          Upload a reference crop of the mark you want to find in the target image.
        </p>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <label className="mb-2 block text-xs font-medium text-slate-300">
          Source reference image
        </label>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-600 bg-[#0b1220] px-3 py-4 text-xs text-slate-300 transition hover:border-blue-500 hover:text-blue-300">
          <Upload className="h-4 w-4" />
          {referenceName ? "Choose another reference" : "Upload reference image"}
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

      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
          <p className="text-[10px] leading-relaxed text-slate-500">
            For best results, use a tightly cropped reference image.
            The first matching method works best when the reference and
            target contain visually similar pixels.
          </p>
        </div>
      </div>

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
          }}
          disabled={processing}
          className="w-full accent-blue-500"
        />
        <p className="mt-1 text-[10px] text-slate-500">
          Higher thresholds reduce uncertain matches but may miss valid ones.
        </p>
      </div>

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

      {match && (
        <div className="space-y-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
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
            This first version uses the detected rectangular region.
            Check the result carefully before using it.
          </p>

          <button
            type="button"
            onClick={handleRemove}
            disabled={processing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40"
          >
            {processing ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <WandSparkles className="h-4 w-4" />
            )}
            Match Background & Remove
          </button>
        </div>
      )}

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

      <button
        type="button"
        onClick={reset}
        disabled={processing}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset Detection
      </button>
    </div>
  );
}
