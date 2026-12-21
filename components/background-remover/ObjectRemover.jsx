
"use client";

import { useState } from "react";
import cvModule from "@techstark/opencv-js";

import {
  Eraser,
  WandSparkles,
  LoaderCircle,
  Info,
} from "lucide-react";

// Cache OpenCV initialization.
let openCvPromise = null;

async function getOpenCV() {
  if (!openCvPromise) {
    openCvPromise = (async () => {
      let cv = cvModule;

      // Handle Promise-based exports.
      if (cv && typeof cv.then === "function") {
        cv = await cv;
      }

      if (!cv) {
        throw new Error("OpenCV module could not be loaded.");
      }

      // Return if already initialized.
      if (cv.Mat && cv.inpaint) {
        return cv;
      }

      // Wait for WebAssembly initialization.
      await new Promise((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          reject(
            new Error("OpenCV initialization timed out.")
          );
        }, 30000);

        const cleanup = () => {
          window.clearTimeout(timeout);
        };

        cv.onRuntimeInitialized = () => {
          cleanup();
          resolve();
        };

        cv.onAbort = (error) => {
          cleanup();

          reject(
            new Error(
              error || "OpenCV could not be initialized."
            )
          );
        };
      });

      if (!cv.Mat || !cv.inpaint) {
        throw new Error(
          "OpenCV inpainting is unavailable."
        );
      }

      return cv;
    })().catch((error) => {
      openCvPromise = null;
      throw error;
    });
  }

  return openCvPromise;
}

// Load original image.
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () => {
      reject(
        new Error("Could not load the original image.")
      );
    };

    image.src = src;
  });
}

export default function ObjectRemover({
  imageSrc,
  selectionMaskCanvas,
  onResult,
  onError,
  selectionCount = 0,
}) {
  const [radius, setRadius] = useState(5);
  const [method, setMethod] = useState("telea");
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState("");

  const handleRemoveObject = async () => {
    if (!imageSrc || !selectionMaskCanvas) {
      onError?.(
        "Please upload an image and select the object to remove."
      );
      return;
    }

    if (processing) return;

    setProcessing(true);
    setStatus("Preparing image...");
    onError?.("");

    let source = null;
    let sourceRgb = null;
    let maskRgba = null;
    let maskGray = null;
    let binaryMask = null;
    let resultRgb = null;
    let resultRgba = null;

    try {
      // Load OpenCV.
      setStatus("Loading image-processing engine...");

      const cv = await getOpenCV();

      // Load original image.
      setStatus("Preparing selection mask...");

      const image = await loadImage(imageSrc);

      // Validate mask dimensions.
      if (
        selectionMaskCanvas.width !== image.naturalWidth ||
        selectionMaskCanvas.height !== image.naturalHeight
      ) {
        throw new Error(
          "The selection mask dimensions do not match the original image. Please reload the image."
        );
      }

      // Read original image and selection mask.
      source = cv.imread(image);
      maskRgba = cv.imread(selectionMaskCanvas);

      // Convert mask to grayscale.
      maskGray = new cv.Mat();

      cv.cvtColor(
        maskRgba,
        maskGray,
        cv.COLOR_RGBA2GRAY
      );

      // Create binary mask.
      // White = remove.
      // Black = preserve.
      binaryMask = new cv.Mat();

      cv.threshold(
        maskGray,
        binaryMask,
        10,
        255,
        cv.THRESH_BINARY
      );

      // Validate selection.
      const selectedPixels = cv.countNonZero(binaryMask);

      if (selectedPixels === 0) {
        throw new Error(
          "Please select the object you want to remove first."
        );
      }

      const totalPixels =
        image.naturalWidth * image.naturalHeight;

      if (selectedPixels / totalPixels > 0.7) {
        throw new Error(
          "Your selection covers most of the image. Please select only the unwanted object."
        );
      }

      // Perform inpainting.
      setStatus("Reconstructing selected area...");

      // Convert original RGBA image to RGB.
      sourceRgb = new cv.Mat();

      cv.cvtColor(
        source,
        sourceRgb,
        cv.COLOR_RGBA2RGB
      );

      resultRgb = new cv.Mat();

      const inpaintMethod =
        method === "telea"
          ? cv.INPAINT_TELEA
          : cv.INPAINT_NS;

      cv.inpaint(
        sourceRgb,
        binaryMask,
        resultRgb,
        radius,
        inpaintMethod
      );

      // Convert reconstructed RGB to RGBA.
      resultRgba = new cv.Mat();

      cv.cvtColor(
        resultRgb,
        resultRgba,
        cv.COLOR_RGB2RGBA
      );

      // Preserve original transparency.
      // No extractChannel() or insertChannel() required.
      const sourceData = source.data;
      const resultData = resultRgba.data;

      for (
        let i = 0;
        i < sourceData.length;
        i += 4
      ) {
        resultData[i + 3] = sourceData[i + 3];
      }

      // Render final result.
      const outputCanvas = document.createElement("canvas");

      outputCanvas.width = image.naturalWidth;
      outputCanvas.height = image.naturalHeight;

      cv.imshow(outputCanvas, resultRgba);

      // Export PNG.
      setStatus("Generating output image...");

      const blob = await new Promise((resolve, reject) => {
        outputCanvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(
                new Error("Could not create the output image.")
              );
            }
          },
          "image/png"
        );
      });

      onResult?.({
        blob,
        fileName: "object-removed.png",
      });

      setStatus("Object removal completed.");

    } catch (error) {
      console.error(
        "Object removal error:",
        error
      );

      const message =
        error?.message ||
        "Something went wrong while removing the object.";

      onError?.(message);
      setStatus("");

    } finally {
      // Release OpenCV memory.
      [
        source,
        sourceRgb,
        maskRgba,
        maskGray,
        binaryMask,
        resultRgb,
        resultRgba,
      ].forEach((mat) => {
        if (mat) {
          mat.delete();
        }
      });

      setProcessing(false);
    }
  };

  return (
    <div className="space-y-4">

      {/* TOOL INTRODUCTION */}

      <div>
        <div className="mb-2 flex items-center gap-2">
          <Eraser className="h-4 w-4 text-blue-400" />

          <h4 className="text-xs font-semibold text-white">
            Object Removal
          </h4>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          Select an unwanted object on the image, then remove it.
          Nearby pixels are used to reconstruct the selected area.
        </p>
      </div>

      {/* INPAINTING METHOD */}

      <div>
        <label className="mb-2 block text-xs font-medium text-slate-300">
          Reconstruction Method
        </label>

        <select
          value={method}
          onChange={(event) =>
            setMethod(event.target.value)
          }
          disabled={processing}
          className="w-full rounded-lg border border-slate-700 bg-[#101827] px-3 py-2.5 text-xs text-white outline-none focus:border-blue-500 disabled:opacity-50"
        >
          <option value="telea">
            Telea (Recommended)
          </option>

          <option value="ns">
            Navier-Stokes
          </option>
        </select>

        <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
          Telea is generally a good starting point for small object removal.
        </p>
      </div>

      {/* INPAINTING RADIUS */}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-medium text-slate-300">
            Reconstruction Radius
          </label>

          <span className="text-xs tabular-nums text-blue-400">
            {radius}px
          </span>
        </div>

        <input
          type="range"
          min="1"
          max="15"
          step="1"
          value={radius}
          onChange={(event) =>
            setRadius(Number(event.target.value))
          }
          disabled={processing}
          className="w-full accent-blue-500"
        />

        <div className="flex justify-between text-[10px] text-slate-600">
          <span>Fine</span>
          <span>Wide</span>
        </div>
      </div>

      {/* SELECTION STATUS */}

      <div className="rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />

          <div>
            <p className="text-xs font-medium text-slate-200">
              Selection required
            </p>

            <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
              Use Brush, Rectangle or Lasso to mark the unwanted object.
              The blue highlighted area will be reconstructed.
            </p>
          </div>
        </div>
      </div>

      {/* PROCESSING STATUS */}

      {status && (
        <div className="flex items-center gap-2 text-[10px] text-emerald-400">
          {processing ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <WandSparkles className="h-3.5 w-3.5" />
          )}

          <span>{status}</span>
        </div>
      )}

      {/* REMOVE BUTTON */}

      <button
        type="button"
        onClick={handleRemoveObject}
        disabled={
          processing ||
          !imageSrc ||
          !selectionMaskCanvas
        }
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-blue-600/10 transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {processing ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Processing Image...
          </>
        ) : (
          <>
            <WandSparkles className="h-4 w-4" />
            Remove Object
          </>
        )}
      </button>

    </div>
  );
}
