
"use client";

import { useState } from "react";
import {
  ImageIcon,
  WandSparkles,
  Info,
  LoaderCircle,
  Sun,
  Contrast,
} from "lucide-react";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Unable to load the original image."));

    image.src = src;
  });
}

// Estimate the broad illumination and paper colour.
// Fine details such as text are softened out of this map.
function createIlluminationMap(image, width, height) {
  const maxDimension = 700;
  const scale = Math.min(
    1,
    maxDimension / Math.max(width, height)
  );

  const smallWidth = Math.max(1, Math.round(width * scale));
  const smallHeight = Math.max(1, Math.round(height * scale));

  const padding = 48;
  const blurRadius = 18;

  const smallCanvas = document.createElement("canvas");
  smallCanvas.width = smallWidth;
  smallCanvas.height = smallHeight;

  const smallCtx = smallCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  smallCtx.drawImage(
    image,
    0,
    0,
    smallWidth,
    smallHeight
  );

  // Add padding to reduce blur artefacts near image edges.
  const paddedCanvas = document.createElement("canvas");
  paddedCanvas.width = smallWidth + padding * 2;
  paddedCanvas.height = smallHeight + padding * 2;

  const paddedCtx = paddedCanvas.getContext("2d");
  paddedCtx.fillStyle = "#FFFFFF";
  paddedCtx.fillRect(
    0,
    0,
    paddedCanvas.width,
    paddedCanvas.height
  );

  paddedCtx.drawImage(
    smallCanvas,
    padding,
    padding
  );

  // Create a heavily softened illumination estimate.
  const blurredCanvas = document.createElement("canvas");
  blurredCanvas.width = paddedCanvas.width;
  blurredCanvas.height = paddedCanvas.height;

  const blurredCtx = blurredCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  blurredCtx.filter = `blur(${blurRadius}px)`;
  blurredCtx.drawImage(paddedCanvas, 0, 0);
  blurredCtx.filter = "none";

  // Remove the padding.
  const illuminationCanvas = document.createElement("canvas");
  illuminationCanvas.width = smallWidth;
  illuminationCanvas.height = smallHeight;

  const illuminationCtx = illuminationCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  illuminationCtx.drawImage(
    blurredCanvas,
    padding,
    padding,
    smallWidth,
    smallHeight,
    0,
    0,
    smallWidth,
    smallHeight
  );

  // Expand the smooth illumination map to original dimensions.
  const fullMap = document.createElement("canvas");
  fullMap.width = width;
  fullMap.height = height;

  const fullMapCtx = fullMap.getContext("2d", {
    willReadFrequently: true,
  });

  fullMapCtx.imageSmoothingEnabled = true;
  fullMapCtx.imageSmoothingQuality = "high";

  fullMapCtx.drawImage(
    illuminationCanvas,
    0,
    0,
    width,
    height
  );

  return fullMap;
}

function clamp(value, min = 0, max = 255) {
  return Math.max(min, Math.min(max, value));
}

export default function WhiteBackgroundMaker({
  imageSrc,
  onResult,
  onError,
}) {
  const [strength, setStrength] = useState(85);
  const [paperBrightness, setPaperBrightness] = useState(245);
  const [processing, setProcessing] = useState(false);

  const applyEnhancement = async () => {
    if (!imageSrc) {
      onError?.("Upload an image first.");
      return;
    }

    setProcessing(true);
    onError?.("");

    try {
      const image = await loadImage(imageSrc);

      const width = image.naturalWidth;
      const height = image.naturalHeight;

      if (!width || !height) {
        throw new Error("Invalid image dimensions.");
      }

      // Original image workspace.
      const output = document.createElement("canvas");
      output.width = width;
      output.height = height;

      const ctx = output.getContext("2d", {
        willReadFrequently: true,
      });

      if (!ctx) {
        throw new Error("Unable to create image workspace.");
      }

      ctx.drawImage(image, 0, 0, width, height);

      // Estimate the uneven lighting and paper colour.
      const illuminationMap = createIlluminationMap(
        image,
        width,
        height
      );

      const mapCtx = illuminationMap.getContext("2d", {
        willReadFrequently: true,
      });

      const strengthFactor = strength / 100;
      const target = paperBrightness;

      // Process in small strips to reduce memory consumption.
      const stripHeight = 64;

      for (let y = 0; y < height; y += stripHeight) {
        const rows = Math.min(stripHeight, height - y);

        const originalData = ctx.getImageData(
          0,
          y,
          width,
          rows
        );

        const illuminationData = mapCtx.getImageData(
          0,
          y,
          width,
          rows
        );

        const original = originalData.data;
        const illumination = illuminationData.data;

        for (let i = 0; i < original.length; i += 4) {
          const r = original[i];
          const g = original[i + 1];
          const b = original[i + 2];

          const bgR = Math.max(45, illumination[i]);
          const bgG = Math.max(45, illumination[i + 1]);
          const bgB = Math.max(45, illumination[i + 2]);

          // Estimate background brightness.
          const backgroundLuminance =
            0.299 * bgR +
            0.587 * bgG +
            0.114 * bgB;

          const safeLuminance = Math.max(
            45,
            backgroundLuminance
          );

          // Main illumination correction.
          const luminanceGain = Math.min(
            2.0,
            target / safeLuminance
          );

          // Gentle channel correction also helps reduce
          // yellow or coloured illumination from the paper.
          const redGain =
            luminanceGain * 0.55 +
            Math.min(2.0, target / bgR) * 0.45;

          const greenGain =
            luminanceGain * 0.55 +
            Math.min(2.0, target / bgG) * 0.45;

          const blueGain =
            luminanceGain * 0.55 +
            Math.min(2.0, target / bgB) * 0.45;

          // Apply correction without replacing the pixel
          // with a flat white colour.
          const correctedR = clamp(r * redGain);
          const correctedG = clamp(g * greenGain);
          const correctedB = clamp(b * blueGain);

          original[i] = clamp(
            r + (correctedR - r) * strengthFactor
          );

          original[i + 1] = clamp(
            g + (correctedG - g) * strengthFactor
          );

          original[i + 2] = clamp(
            b + (correctedB - b) * strengthFactor
          );

          // Preserve the original transparency.
        }

        ctx.putImageData(originalData, 0, y);
      }

      const blob = await new Promise((resolve, reject) => {
        output.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error("Unable to export the image."));
        }, "image/png");
      });

      onResult?.({
        blob,
        fileName: "clean-document.png",
      });
    } catch (error) {
      onError?.(
        error.message || "Document enhancement failed."
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-blue-400" />

          <h4 className="text-xs font-semibold text-white">
            Document Enhancement
          </h4>
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
          Automatically reduce uneven lighting, shadows and
          paper colour variations while preserving document
          content.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <Contrast className="h-3.5 w-3.5" />
            Correction Strength
          </label>

          <span className="text-xs text-blue-400">
            {strength}%
          </span>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={strength}
          onChange={(event) =>
            setStrength(Number(event.target.value))
          }
          className="w-full accent-blue-500"
        />

        <p className="text-[10px] text-slate-500">
          Controls how strongly uneven illumination is corrected.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <Sun className="h-3.5 w-3.5" />
            Paper Brightness
          </label>

          <span className="text-xs text-blue-400">
            {paperBrightness}
          </span>
        </div>

        <input
          type="range"
          min="220"
          max="255"
          step="1"
          value={paperBrightness}
          onChange={(event) =>
            setPaperBrightness(Number(event.target.value))
          }
          className="w-full accent-blue-500"
        />

        <p className="text-[10px] text-slate-500">
          Higher values aim for a brighter paper appearance.
        </p>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />

          <p className="text-[10px] leading-relaxed text-slate-400">
            This is an illumination correction process, not
            object removal. Very dark shadows, strong gradients
            or extremely faint writing may still require further
            refinement.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={applyEnhancement}
        disabled={processing || !imageSrc}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {processing ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Enhancing Document...
          </>
        ) : (
          <>
            <WandSparkles className="h-4 w-4" />
            Clean Document
          </>
        )}
      </button>

      <p className="text-center text-[10px] text-slate-600">
        Output: PNG · Original dimensions · Browser processing
      </p>
    </div>
  );
}
