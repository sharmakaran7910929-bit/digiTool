
"use client";

import { useEffect, useRef, useState } from "react";
import {
  ImageIcon,
  WandSparkles,
  LoaderCircle,
  Sun,
  Contrast,
  Crop,
  RotateCcw,
  Check,
  AlertTriangle,
  Move,
} from "lucide-react";

const MAX_OUTPUT_PIXELS = 18_000_000;
const DETECTION_MAX_SIDE = 320;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Unable to load the original image."));

    image.src = src;
  });
}

function clamp(value, min = 0, max = 255) {
  return Math.max(min, Math.min(max, value));
}

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function getFullImageCorners(image) {
  const width = image.naturalWidth - 1;
  const height = image.naturalHeight - 1;

  return {
    tl: { x: 0, y: 0 },
    tr: { x: width, y: 0 },
    br: { x: width, y: height },
    bl: { x: 0, y: height },
  };
}

function detectDocumentCorners(image) {
  const scale = Math.min(
    1,
    DETECTION_MAX_SIDE /
      Math.max(image.naturalWidth, image.naturalHeight)
  );

  const width = Math.max(
    1,
    Math.round(image.naturalWidth * scale)
  );

  const height = Math.max(
    1,
    Math.round(image.naturalHeight * scale)
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!ctx) {
    throw new Error("Unable to prepare document detection.");
  }

  ctx.drawImage(image, 0, 0, width, height);

  const pixels = ctx.getImageData(
    0,
    0,
    width,
    height
  ).data;

  const mask = new Uint8Array(width * height);

  // Detect bright, relatively low-saturation paper pixels.
  for (let i = 0; i < width * height; i++) {
    const p = i * 4;

    const r = pixels[p];
    const g = pixels[p + 1];
    const b = pixels[p + 2];

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max - min;
    const y = luminance(r, g, b);

    if (y > 105 && sat < 92) {
      mask[i] = 1;
    }
  }

  // Dilate the mask to connect small gaps.
  const dilated = new Uint8Array(mask.length);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let found = 0;

      for (let dy = -1; dy <= 1 && !found; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (mask[(y + dy) * width + (x + dx)]) {
            found = 1;
            break;
          }
        }
      }

      dilated[y * width + x] = found;
    }
  }

  // Erode after dilation to close small holes.
  const closed = new Uint8Array(mask.length);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let all = 1;

      for (let dy = -1; dy <= 1 && all; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dilated[(y + dy) * width + (x + dx)]) {
            all = 0;
            break;
          }
        }
      }

      closed[y * width + x] = all;
    }
  }

  // Find the largest connected paper region.
  const visited = new Uint8Array(closed.length);
  const queue = new Int32Array(closed.length);

  let best = [];

  for (let start = 0; start < closed.length; start++) {
    if (!closed[start] || visited[start]) continue;

    let head = 0;
    let tail = 0;
    const component = [];

    queue[tail++] = start;
    visited[start] = 1;

    while (head < tail) {
      const index = queue[head++];
      component.push(index);

      const x = index % width;
      const y = Math.floor(index / width);

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;

          const nx = x + dx;
          const ny = y + dy;

          if (
            nx < 0 ||
            ny < 0 ||
            nx >= width ||
            ny >= height
          ) {
            continue;
          }

          const ni = ny * width + nx;

          if (closed[ni] && !visited[ni]) {
            visited[ni] = 1;
            queue[tail++] = ni;
          }
        }
      }
    }

    if (component.length > best.length) {
      best = component;
    }
  }

  const imageArea = width * height;

  if (best.length < imageArea * 0.12) {
    throw new Error(
      "Paper edges could not be detected confidently."
    );
  }

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (const index of best) {
    const x = index % width;
    const y = Math.floor(index / width);

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  const findExtreme = (kind) => {
    let chosen = best[0];

    let score =
      kind === "minSum" || kind === "minDiff"
        ? Infinity
        : -Infinity;

    for (const index of best) {
      const x = index % width;
      const y = Math.floor(index / width);

      const value = kind.includes("Sum")
        ? x + y
        : x - y;

      const isMin = kind.startsWith("min");

      if (
        (isMin && value < score) ||
        (!isMin && value > score)
      ) {
        score = value;
        chosen = index;
      }
    }

    return {
      x: (chosen % width) / scale,
      y: Math.floor(chosen / width) / scale,
    };
  };

  const corners = {
    tl: findExtreme("minSum"),
    tr: findExtreme("maxDiff"),
    br: findExtreme("maxSum"),
    bl: findExtreme("minDiff"),
  };

  const boxArea = (maxX - minX) * (maxY - minY);

  if (boxArea < imageArea * 0.15) {
    throw new Error("Detected paper area is too small.");
  }

  return corners;
}

function solveLinearSystem(matrix, values) {
  const n = values.length;

  const a = matrix.map((row, i) => [
    ...row,
    values[i],
  ]);

  for (let col = 0; col < n; col++) {
    let pivot = col;

    for (let row = col + 1; row < n; row++) {
      if (
        Math.abs(a[row][col]) >
        Math.abs(a[pivot][col])
      ) {
        pivot = row;
      }
    }

    if (Math.abs(a[pivot][col]) < 1e-10) {
      throw new Error(
        "Unable to correct document perspective. Please adjust the crop corners."
      );
    }

    [a[col], a[pivot]] = [a[pivot], a[col]];

    const divisor = a[col][col];

    for (let j = col; j <= n; j++) {
      a[col][j] /= divisor;
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue;

      const factor = a[row][col];

      for (let j = col; j <= n; j++) {
        a[row][j] -= factor * a[col][j];
      }
    }
  }

  return a.map((row) => row[n]);
}

function perspectiveCrop(image, corners) {
  const { tl, tr, br, bl } = corners;

  const distance = (a, b) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  let outWidth = Math.round(
    Math.max(distance(tl, tr), distance(bl, br))
  );

  let outHeight = Math.round(
    Math.max(distance(tl, bl), distance(tr, br))
  );

  if (!outWidth || !outHeight) {
    throw new Error("Invalid document corners.");
  }

  const factor = Math.min(
    1,
    Math.sqrt(
      MAX_OUTPUT_PIXELS / (outWidth * outHeight)
    )
  );

  outWidth = Math.max(1, Math.round(outWidth * factor));
  outHeight = Math.max(1, Math.round(outHeight * factor));

  const destination = [
    [0, 0, tl.x, tl.y],
    [outWidth - 1, 0, tr.x, tr.y],
    [outWidth - 1, outHeight - 1, br.x, br.y],
    [0, outHeight - 1, bl.x, bl.y],
  ];

  const matrix = [];
  const values = [];

  for (const [x, y, u, v] of destination) {
    matrix.push([
      x, y, 1, 0, 0, 0, -u * x, -u * y,
    ]);
    values.push(u);

    matrix.push([
      0, 0, 0, x, y, 1, -v * x, -v * y,
    ]);
    values.push(v);
  }

  const h = solveLinearSystem(matrix, values);

  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = image.naturalWidth;
  sourceCanvas.height = image.naturalHeight;

  const sourceCtx = sourceCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!sourceCtx) {
    throw new Error("Unable to prepare the crop workspace.");
  }

  sourceCtx.drawImage(image, 0, 0);

  const source = sourceCtx.getImageData(
    0,
    0,
    sourceCanvas.width,
    sourceCanvas.height
  );

  const output = document.createElement("canvas");
  output.width = outWidth;
  output.height = outHeight;

  const outCtx = output.getContext("2d", {
    willReadFrequently: true,
  });

  if (!outCtx) {
    throw new Error("Unable to create the cropped image.");
  }

  const result = outCtx.createImageData(
    outWidth,
    outHeight
  );

  const src = source.data;
  const dst = result.data;

  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;

  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      const denominator =
        h[6] * x + h[7] * y + 1;

      const sx =
        (h[0] * x + h[1] * y + h[2]) /
        denominator;

      const sy =
        (h[3] * x + h[4] * y + h[5]) /
        denominator;

      const di = (y * outWidth + x) * 4;

      if (
        sx < 0 ||
        sy < 0 ||
        sx >= sw - 1 ||
        sy >= sh - 1
      ) {
        dst[di + 3] = 255;
        continue;
      }

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);

      const fx = sx - x0;
      const fy = sy - y0;

      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;

      for (let c = 0; c < 3; c++) {
        const top =
          src[i00 + c] * (1 - fx) +
          src[i10 + c] * fx;

        const bottom =
          src[i01 + c] * (1 - fx) +
          src[i11 + c] * fx;

        dst[di + c] = Math.round(
          top * (1 - fy) + bottom * fy
        );
      }

      dst[di + 3] = 255;
    }
  }

  outCtx.putImageData(result, 0, 0);

  return output;
}

function createBackgroundMap(image, width, height) {
  const scale = Math.min(
    1,
    700 / Math.max(width, height)
  );

  const smallWidth = Math.max(
    1,
    Math.round(width * scale)
  );

  const smallHeight = Math.max(
    1,
    Math.round(height * scale)
  );

  const small = document.createElement("canvas");
  small.width = smallWidth;
  small.height = smallHeight;

  const smallCtx = small.getContext("2d");

  if (!smallCtx) {
    throw new Error("Unable to prepare the background map.");
  }

  smallCtx.drawImage(
    image,
    0,
    0,
    smallWidth,
    smallHeight
  );

  const padding = 40;

  const padded = document.createElement("canvas");

  padded.width = smallWidth + padding * 2;
  padded.height = smallHeight + padding * 2;

  const paddedCtx = padded.getContext("2d");

  paddedCtx.fillStyle = "#fff";
  paddedCtx.fillRect(
    0,
    0,
    padded.width,
    padded.height
  );

  paddedCtx.drawImage(small, padding, padding);

  const blurred = document.createElement("canvas");

  blurred.width = padded.width;
  blurred.height = padded.height;

  const blurredCtx = blurred.getContext("2d");

  blurredCtx.filter = "blur(24px)";
  blurredCtx.drawImage(padded, 0, 0);
  blurredCtx.filter = "none";

  const map = document.createElement("canvas");

  map.width = width;
  map.height = height;

  const mapCtx = map.getContext("2d", {
    willReadFrequently: true,
  });

  if (!mapCtx) {
    throw new Error("Unable to create the background map.");
  }

  mapCtx.imageSmoothingEnabled = true;
  mapCtx.imageSmoothingQuality = "high";

  mapCtx.drawImage(
    blurred,
    padding,
    padding,
    smallWidth,
    smallHeight,
    0,
    0,
    width,
    height
  );

  return map;
}

function removeShadows(
  image,
  strength,
  paperBrightness,
  textProtection
) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;

  const scale = Math.min(
    1,
    Math.sqrt(MAX_OUTPUT_PIXELS / (width * height))
  );

  const outWidth = Math.max(
    1,
    Math.round(width * scale)
  );

  const outHeight = Math.max(
    1,
    Math.round(height * scale)
  );

  const canvas = document.createElement("canvas");

  canvas.width = outWidth;
  canvas.height = outHeight;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!ctx) {
    throw new Error("Unable to create image workspace.");
  }

  ctx.drawImage(image, 0, 0, outWidth, outHeight);

  const backgroundMap = createBackgroundMap(
    image,
    outWidth,
    outHeight
  );

  const mapCtx = backgroundMap.getContext("2d", {
    willReadFrequently: true,
  });

  const stripHeight = 48;
  const strengthFactor = strength / 100;

  for (let y = 0; y < outHeight; y += stripHeight) {
    const rows = Math.min(
      stripHeight,
      outHeight - y
    );

    const originalData = ctx.getImageData(
      0,
      y,
      outWidth,
      rows
    );

    const backgroundData = mapCtx.getImageData(
      0,
      y,
      outWidth,
      rows
    );

    const original = originalData.data;
    const background = backgroundData.data;

    for (let i = 0; i < original.length; i += 4) {
      const r = original[i];
      const g = original[i + 1];
      const b = original[i + 2];

      const br = Math.max(35, background[i]);
      const bg = Math.max(35, background[i + 1]);
      const bb = Math.max(35, background[i + 2]);

      const sourceY = luminance(r, g, b);

      const backgroundY = Math.max(
        35,
        luminance(br, bg, bb)
      );

      const correction = clamp(
        paperBrightness - backgroundY,
        -35,
        100
      );

      // Protect dark text, handwriting and table lines.
      const detail = Math.max(
        0,
        backgroundY - sourceY - 24
      );

      const protection = textProtection
        ? clamp((detail - 5) / 42, 0, 1)
        : 0;

      const localStrength =
        strengthFactor * (1 - protection * 0.92);

      const offset = correction * localStrength;

      original[i] = clamp(r + offset);
      original[i + 1] = clamp(g + offset);
      original[i + 2] = clamp(b + offset);
    }

    ctx.putImageData(originalData, 0, y);
  }

  return canvas;
}

// New stage: balance paper brightness and text clarity.
function adjustBrightnessAndText(canvas, balance) {
  const width = canvas.width;
  const height = canvas.height;

  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!ctx) {
    throw new Error(
      "Unable to prepare brightness and text adjustment."
    );
  }

  // Create a lightly blurred reference to identify local details.
  const blurredCanvas = document.createElement("canvas");
  blurredCanvas.width = width;
  blurredCanvas.height = height;

  const blurredCtx = blurredCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!blurredCtx) {
    throw new Error("Unable to prepare text clarity analysis.");
  }

  blurredCtx.filter = "blur(1.4px)";
  blurredCtx.drawImage(canvas, 0, 0);
  blurredCtx.filter = "none";

  const position = (balance - 50) / 50;

  const brightness = -position * 20;
  const contrast = 1 + position * 0.18;
  const clarity = Math.max(0, position) * 0.42;
  const softness = Math.max(0, -position) * 0.12;

  const stripHeight = 48;

  for (let y = 0; y < height; y += stripHeight) {
    const rows = Math.min(stripHeight, height - y);

    const imageData = ctx.getImageData(
      0,
      y,
      width,
      rows
    );

    const blurredData = blurredCtx.getImageData(
      0,
      y,
      width,
      rows
    );

    const pixels = imageData.data;
    const blurredPixels = blurredData.data;

    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];

      const localR = blurredPixels[i];
      const localG = blurredPixels[i + 1];
      const localB = blurredPixels[i + 2];

      const sourceLuminance = luminance(r, g, b);

      const localLuminance = luminance(
        localR,
        localG,
        localB
      );

      // Difference between the original pixel and its local surroundings.
      const detail = sourceLuminance - localLuminance;

      const absDetail = Math.abs(detail);

      // Avoid unnecessarily sharpening smooth paper areas.
      const edgeMask = clamp(
        (absDetail - 3) / 17,
        0,
        1
      );

      const detailAdjustment =
        detail * (clarity - softness) * edgeMask;

      // Apply balanced brightness and contrast to all colour channels.
      pixels[i] = clamp(
        (r - 220) * contrast +
          220 +
          brightness +
          detailAdjustment
      );

      pixels[i + 1] = clamp(
        (g - 220) * contrast +
          220 +
          brightness +
          detailAdjustment
      );

      pixels[i + 2] = clamp(
        (b - 220) * contrast +
          220 +
          brightness +
          detailAdjustment
      );
    }

    ctx.putImageData(imageData, 0, y);
  }

  return canvas;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(
          new Error("Unable to export the enhanced document.")
        );
      }
    }, "image/png");
  });
}

export default function WhiteBackgroundMaker({
  imageSrc,
  onResult,
  onError,
}) {
  const [autoCrop, setAutoCrop] = useState(false);

  const [cropCorners, setCropCorners] = useState(null);
  const [cropDimensions, setCropDimensions] = useState({
    width: 0,
    height: 0,
  });

  const [activeCorner, setActiveCorner] = useState(null);
  const [showCropEditor, setShowCropEditor] = useState(false);
  const [cropConfirmed, setCropConfirmed] = useState(false);

  const [strength, setStrength] = useState(80);
  const [brightnessTextBalance, setBrightnessTextBalance] =
    useState(50);
  const [textProtection, setTextProtection] = useState(true);

  const [processing, setProcessing] = useState(false);
  const [cropStatus, setCropStatus] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  const cropSvgRef = useRef(null);

  // Reset crop and preview whenever a different image is uploaded.
  useEffect(() => {
    setCropCorners(null);
    setCropDimensions({ width: 0, height: 0 });
    setActiveCorner(null);
    setShowCropEditor(false);
    setCropConfirmed(false);
    setCropStatus("");
    setPreviewUrl("");
  }, [imageSrc]);

  // Release the previous preview URL when it changes or the component unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleAutoCropToggle = () => {
    setAutoCrop((previous) => {
      const next = !previous;

      if (!next) {
        setCropCorners(null);
        setCropDimensions({ width: 0, height: 0 });
        setActiveCorner(null);
        setShowCropEditor(false);
        setCropConfirmed(false);
        setCropStatus(
          "Original image boundaries will be preserved."
        );
      } else {
        setCropStatus(
          "Click Clean Document to detect and adjust the paper edges."
        );
      }

      return next;
    });
  };

  // Convert the pointer position from the displayed image
  // into the original image's natural pixel coordinates.
  const getCropPoint = (event) => {
    const svg = cropSvgRef.current;

    if (!svg || !cropDimensions.width || !cropDimensions.height) {
      return null;
    }

    const rect = svg.getBoundingClientRect();

    if (!rect.width || !rect.height) return null;

    const x =
      ((event.clientX - rect.left) / rect.width) *
      cropDimensions.width;

    const y =
      ((event.clientY - rect.top) / rect.height) *
      cropDimensions.height;

    return {
      x: Math.max(
        0,
        Math.min(cropDimensions.width - 1, x)
      ),
      y: Math.max(
        0,
        Math.min(cropDimensions.height - 1, y)
      ),
    };
  };

  const handleCropPointerMove = (event) => {
    if (!activeCorner) return;

    const point = getCropPoint(event);

    if (!point) return;

    setCropCorners((previous) => {
      if (!previous) return previous;

      return {
        ...previous,
        [activeCorner]: point,
      };
    });
  };

  const handleCropPointerUp = () => {
    setActiveCorner(null);
  };

  const startCornerDrag = (event, corner) => {
    event.preventDefault();
    event.stopPropagation();

    setActiveCorner(corner);

    if (cropSvgRef.current) {
      cropSvgRef.current.setPointerCapture(event.pointerId);
    }
  };

  const openCropEditor = () => {
    if (!cropCorners) return;

    setCropConfirmed(false);
    setShowCropEditor(true);
    setCropStatus("Adjust the four corners to match the paper edges.");
  };

  const confirmCrop = () => {
    if (!cropCorners) return;

    setActiveCorner(null);
    setCropConfirmed(true);
    setShowCropEditor(false);

    setCropStatus(
      "Crop confirmed. Click Clean Document to apply the crop and remove shadows."
    );
  };

  const applyEnhancement = async () => {
    if (!imageSrc) {
      onError?.("Upload an image first.");
      return;
    }

    setProcessing(true);
    onError?.("");
    setCropStatus("");

    try {
      const original = await loadImage(imageSrc);

      let workingImage = original;

      // First click: detect edges and open the manual crop editor.
      if (autoCrop && !cropCorners) {
        setCropStatus("Detecting document edges...");

        const dimensions = {
          width: original.naturalWidth,
          height: original.naturalHeight,
        };

        setCropDimensions(dimensions);

        let detectedCorners;

        try {
          detectedCorners = detectDocumentCorners(original);

          setCropStatus(
            "Paper edges detected. Adjust the corners if needed."
          );
        } catch {
          // If detection fails, let the user crop manually.
          detectedCorners = getFullImageCorners(original);

          setCropStatus(
            "Automatic detection could not find the paper edges. Set all four corners manually."
          );
        }

        setCropCorners(detectedCorners);
        setCropConfirmed(false);
        setShowCropEditor(true);

        return;
      }

      // If the user has not confirmed the crop, reopen the editor.
      if (autoCrop && cropCorners && !cropConfirmed) {
        setShowCropEditor(true);

        setCropStatus(
          "Adjust and confirm the crop before processing."
        );

        return;
      }

      // Apply the user's four selected corners.
      if (autoCrop && cropCorners && cropConfirmed) {
        setCropStatus("Applying your selected document crop...");

        const croppedCanvas = perspectiveCrop(
          original,
          cropCorners
        );

        workingImage = await loadImage(
          croppedCanvas.toDataURL("image/png")
        );

        setCropStatus(
          "Selected crop applied. Correcting shadows..."
        );
      } else {
        setCropStatus(
          "Original image boundaries will be preserved."
        );
      }

      // Stage 1: correct uneven lighting and shadows.
      const shadowCorrected = removeShadows(
        workingImage,
        strength,
        245,
        textProtection
      );

      // Stage 2: adjust paper brightness and text clarity.
      setCropStatus(
        "Adjusting paper brightness and text clarity..."
      );

      const enhanced = adjustBrightnessAndText(
        shadowCorrected,
        brightnessTextBalance
      );

      // Stage 3: export the final result.
      const blob = await canvasToBlob(enhanced);
      const url = URL.createObjectURL(blob);

      setPreviewUrl(url);

      onResult?.({
        blob,
        fileName: autoCrop
          ? "cropped-clean-document.png"
          : "clean-document.png",
      });

      setCropStatus(
        autoCrop
          ? "Document cropped and enhanced successfully."
          : "Document enhanced successfully."
      );
    } catch (error) {
      setCropStatus("");

      onError?.(
        error?.message || "Document enhancement failed."
      );
    } finally {
      setProcessing(false);
    }
  };

  const resetControls = () => {
    setAutoCrop(false);

    setCropCorners(null);
    setCropDimensions({ width: 0, height: 0 });
    setActiveCorner(null);
    setShowCropEditor(false);
    setCropConfirmed(false);

    setStrength(80);
    setBrightnessTextBalance(50);
    setTextProtection(true);

    setCropStatus("");
    setPreviewUrl("");
    onError?.("");
  };

  const cropPointString = cropCorners
    ? [
        cropCorners.tl,
        cropCorners.tr,
        cropCorners.br,
        cropCorners.bl,
      ]
        .map((point) => `${point.x},${point.y}`)
        .join(" ")
    : "";

  const cornerRadius = cropDimensions.width
    ? Math.max(12, cropDimensions.width * 0.018)
    : 16;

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
          Reduce uneven lighting and shadows while protecting
          printed text, handwriting, signatures and table lines.
        </p>
      </div>

      {/* Automatic and user-adjusted cropping */}
      <div className="space-y-3 rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-blue-400" />

            <span className="text-xs font-medium text-white">
              Automatic document cropping
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoCrop}
            onClick={handleAutoCropToggle}
            className={`relative h-6 w-11 rounded-full transition ${
              autoCrop ? "bg-blue-600" : "bg-slate-600"
            }`}
          >
            <span
              className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                autoCrop ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        <p className="text-[10px] leading-relaxed text-slate-400">
          {autoCrop
            ? "Detect the paper automatically, then manually adjust all four corners before processing."
            : "Off: the complete original photograph and its boundaries will be preserved."}
        </p>

        {autoCrop && (
          <>
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />

              <p className="text-[10px] leading-relaxed text-slate-400">
                Automatic detection is an estimate. Always check
                the four crop points, especially around corners,
                signatures and page edges.
              </p>
            </div>

            {cropCorners && !showCropEditor && (
              <button
                type="button"
                onClick={openCropEditor}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs text-blue-300 transition hover:bg-blue-500/20"
              >
                <Crop className="h-3.5 w-3.5" />
                Adjust Crop Edges
              </button>
            )}
          </>
        )}

        {/* Interactive crop editor */}
        {autoCrop && showCropEditor && cropCorners && (
          <div className="space-y-3 rounded-lg border border-blue-500/30 bg-slate-950/70 p-3">
            <div className="flex items-center gap-2">
              <Move className="h-4 w-4 text-blue-400" />

              <span className="text-xs font-medium text-white">
                Adjust document edges
              </span>
            </div>

            <p className="text-[10px] leading-relaxed text-slate-400">
              Drag each blue circle to the exact paper corner.
              The selected area will be straightened using
              perspective correction.
            </p>

            <div className="relative w-full overflow-hidden rounded-lg bg-black">
              <img
                src={imageSrc}
                alt="Document crop adjustment"
                draggable={false}
                className="block h-auto w-full select-none"
              />

              <svg
                ref={cropSvgRef}
                viewBox={`0 0 ${cropDimensions.width} ${cropDimensions.height}`}
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full touch-none"
                onPointerMove={handleCropPointerMove}
                onPointerUp={handleCropPointerUp}
                onPointerCancel={handleCropPointerUp}
              >
                <polygon
                  points={cropPointString}
                  fill="rgba(37, 99, 235, 0.12)"
                  stroke="#3B82F6"
                  strokeWidth={Math.max(
                    3,
                    cropDimensions.width * 0.004
                  )}
                  strokeLinejoin="round"
                />

                {[
                  { key: "tl", label: "Top left" },
                  { key: "tr", label: "Top right" },
                  { key: "br", label: "Bottom right" },
                  { key: "bl", label: "Bottom left" },
                ].map(({ key, label }) => (
                  <g key={key}>
                    <circle
                      cx={cropCorners[key].x}
                      cy={cropCorners[key].y}
                      r={cornerRadius * 1.6}
                      fill="rgba(37, 99, 235, 0.18)"
                    />

                    <circle
                      cx={cropCorners[key].x}
                      cy={cropCorners[key].y}
                      r={cornerRadius}
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth={Math.max(
                        3,
                        cropDimensions.width * 0.003
                      )}
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(event) =>
                        startCornerDrag(event, key)
                      }
                      aria-label={`Drag ${label} crop corner`}
                    />
                  </g>
                ))}
              </svg>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCropEditor(false);
                  setActiveCorner(null);
                  setCropStatus(
                    "Crop adjustment cancelled. Your previous crop settings are retained."
                  );
                }}
                className="rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-300 transition hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmCrop}
                className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-500"
              >
                <Check className="h-3.5 w-3.5" />
                Confirm Crop
              </button>
            </div>

            <p className="text-center text-[10px] text-slate-500">
              Four corners · Manual adjustment · Perspective correction
            </p>
          </div>
        )}

        {autoCrop && cropConfirmed && !showCropEditor && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2">
            <Check className="h-4 w-4 shrink-0 text-emerald-400" />

            <p className="text-[10px] text-emerald-300">
              Your crop boundaries are confirmed.
            </p>
          </div>
        )}
      </div>

      {/* Shadow correction */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <Contrast className="h-3.5 w-3.5" />
            Shadow Correction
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
          Controls how strongly broad lighting differences are corrected.
        </p>
      </div>

      {/* Brightness and text clarity */}
      <div className="space-y-3 rounded-xl border border-slate-700 bg-[#101827] p-3">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <Sun className="h-3.5 w-3.5" />
            Brightness &amp; Text Clarity
          </label>

          <span className="text-xs text-blue-400">
            {brightnessTextBalance}
          </span>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={brightnessTextBalance}
          onChange={(event) =>
            setBrightnessTextBalance(Number(event.target.value))
          }
          className="w-full accent-blue-500"
        />

        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span>Brighter paper</span>
          <span>Clearer text</span>
        </div>

        <div className="flex items-center justify-between text-[9px] text-slate-600">
          <span>Bright</span>
          <span>Balanced</span>
          <span>Text clarity</span>
        </div>

        <p className="text-[10px] leading-relaxed text-slate-500">
          Move left to brighten paper and soften text contrast.
          Move right to strengthen text contrast and improve edge
          clarity. The centre maintains a neutral adjustment.
        </p>
      </div>

      {/* Text protection */}
      <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-[#101827] p-3">
        <span className="flex items-start gap-2">
          <Check className="mt-0.5 h-4 w-4 text-emerald-400" />

          <span>
            <span className="block text-xs font-medium text-white">
              Protect text and details
            </span>

            <span className="mt-1 block text-[10px] text-slate-400">
              Reduces correction around dark text, handwriting and table lines.
            </span>
          </span>
        </span>

        <input
          type="checkbox"
          checked={textProtection}
          onChange={(event) =>
            setTextProtection(event.target.checked)
          }
          className="h-4 w-4 accent-blue-500"
        />
      </label>

      {cropStatus && (
        <p className="text-[10px] leading-relaxed text-slate-400">
          {cropStatus}
        </p>
      )}

      {/* Processed preview */}
      {previewUrl && (
        <div className="space-y-2 rounded-xl border border-slate-700 bg-[#101827] p-3">
          <p className="text-xs font-medium text-white">
            Latest processed preview
          </p>

          <img
            src={previewUrl}
            alt="Enhanced document preview"
            className="max-h-80 w-full rounded-lg bg-white object-contain"
          />

          <p className="text-[10px] text-slate-500">
            Review the crop and text carefully before using the exported result.
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={resetControls}
          disabled={processing}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 px-3 py-3 text-xs text-slate-300 transition hover:bg-slate-700 disabled:opacity-40"
          title="Reset controls"
        >
          <RotateCcw className="h-4 w-4" />
          Reset
        </button>

        <button
          type="button"
          onClick={applyEnhancement}
          disabled={processing || !imageSrc}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {processing ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Processing Document...
            </>
          ) : (
            <>
              <WandSparkles className="h-4 w-4" />
              Clean Document
            </>
          )}
        </button>
      </div>

      <p className="text-center text-[10px] text-slate-600">
        PNG output · Browser processing · No external API
      </p>
    </div>
  );
}
