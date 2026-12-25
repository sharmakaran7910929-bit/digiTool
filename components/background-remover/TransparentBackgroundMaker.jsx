
"use client";

import { useState } from "react";
import {
  Layers,
  WandSparkles,
  LoaderCircle,
  Download,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

export default function TransparentBackgroundMaker({
  imageSrc,
  selectionMaskCanvas,
  selectionCount = 0,
  onResult,
  onError,
}) {
  const [processing, setProcessing] = useState(false);

  const makeTransparent = async () => {
    if (processing) return;

    if (!imageSrc) {
      onError?.("Please upload an image first.");
      return;
    }

    if (!selectionMaskCanvas) {
      onError?.("Please select an area using Brush, Rectangle or Lasso.");
      return;
    }

    setProcessing(true);
    onError?.("");

    try {
      const image = new Image();

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(
          new Error("Unable to load the original image.")
        );
        image.src = imageSrc;
      });

      const width = image.naturalWidth;
      const height = image.naturalHeight;

      if (
        selectionMaskCanvas.width !== width ||
        selectionMaskCanvas.height !== height
      ) {
        throw new Error("Selection dimensions do not match the image.");
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d", {
        willReadFrequently: true,
      });

      if (!ctx) {
        throw new Error("Unable to create image processing canvas.");
      }

      // Draw original image.
      ctx.drawImage(image, 0, 0, width, height);

      // Read the black-and-white selection mask.
      const maskCtx = selectionMaskCanvas.getContext("2d", {
        willReadFrequently: true,
      });

      if (!maskCtx) {
        throw new Error("Unable to read the selection mask.");
      }

      const maskData = maskCtx.getImageData(
        0,
        0,
        width,
        height
      );

      // Convert mask brightness into transparency.
      // White = visible selected area.
      // Black = transparent unselected area.
      for (let i = 0; i < maskData.data.length; i += 4) {
        const brightness =
          (
            maskData.data[i] +
            maskData.data[i + 1] +
            maskData.data[i + 2]
          ) / 3;

        maskData.data[i] = 255;
        maskData.data[i + 1] = 255;
        maskData.data[i + 2] = 255;
        maskData.data[i + 3] = Math.round(brightness);
      }

      const alphaMask = document.createElement("canvas");
      alphaMask.width = width;
      alphaMask.height = height;

      const alphaCtx = alphaMask.getContext("2d");

      if (!alphaCtx) {
        throw new Error("Unable to create transparency mask.");
      }

      alphaCtx.putImageData(maskData, 0, 0);

      // Keep selected pixels and remove everything else.
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(alphaMask, 0, 0);
      ctx.globalCompositeOperation = "source-over";

      // Export as PNG to preserve transparency.
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("Unable to export transparent PNG."));
          }
        }, "image/png");
      });

      onResult?.({
        blob,
        fileName: "transparent-background.png",
        type: "image/png",
      });
    } catch (error) {
      onError?.(
        error?.message || "Unable to create transparent background."
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-blue-400" />

          <h3 className="text-xs font-semibold text-white">
            Transparent Background
          </h3>
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
          Select the part of your image that you want to keep.
          Everything outside the selection will become transparent.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#101827] p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">
            Selected area
          </span>

          <span className="text-xs font-medium text-blue-400">
            {selectionCount > 0 ? "Selection ready" : "No selection"}
          </span>
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Use Brush, Rectangle or Lasso from the left toolbar
          to mark the area you want to preserve.
        </p>
      </div>

      <button
        type="button"
        onClick={makeTransparent}
        disabled={processing || !imageSrc || !selectionMaskCanvas || selectionCount === 0}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-blue-600/10 transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {processing ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          <>
            <WandSparkles className="h-4 w-4" />
            Make Background Transparent
          </>
        )}
      </button>

      <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-[#101827] p-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />

        <p className="text-[10px] leading-relaxed text-slate-500">
          Processing happens locally in your browser.
          The output is a PNG image with genuine transparency.
        </p>
      </div>
    </div>
  );
}
