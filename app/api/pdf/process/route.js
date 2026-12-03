import { NextResponse } from "next/server";
import { PDFDocument, degrees } from "pdf-lib";
import sharp from "sharp";
import JSZip from "jszip";
import {
  createCanvas,
  DOMMatrix,
  ImageData,
  Path2D,
} from "@napi-rs/canvas";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { captureActivity } from "../../../../lib/captureActivity";


const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_SIZE = 10 * 1024 * 1024;
const MAX_COMPRESSION_SIZE = 3 * 1024 * 1024;
const MAX_FILES = 20;
const MAX_RENDER_PAGES = 50;
const MAX_PAGE_PIXELS = 12_000_000;

const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|webp|avif)$/i;

const QUALITY_PROFILES = {
  high: { scale: 1.5, quality: 0.82 },
  medium: { scale: 1.15, quality: 0.68 },
  low: { scale: 0.9, quality: 0.5 },
};

function error(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function getFilename(file) {
  return file.name || "document";
}

function isPdf(file) {
  return (
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf")
  );
}

function isImage(file) {
  return (
    ["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) ||
    IMAGE_EXTENSIONS.test(file.name)
  );
}

async function loadPdf(buffer) {
  try {
    return await PDFDocument.load(buffer, {
      ignoreEncryption: false,
    });
  } catch (err) {
    console.error("PDF-LIB loading error:", err);

    throw new Error(
      "Unable to open this PDF with the PDF document processor. It may be password-protected, damaged, or unsupported."
    );
  }
}

function parsePageRange(value, totalPages) {
  if (!value || !value.trim()) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  const selected = [];

  for (const part of value.split(",")) {
    const match = part.trim().match(/^(\d+)(?:-(\d+))?$/);

    if (!match) {
      throw new Error(`Invalid page range: ${part}`);
    }

    const start = Number(match[1]);
    const end = Number(match[2] || start);

    if (start < 1 || end < start || end > totalPages) {
      throw new Error(
        `Page range ${part} is invalid. This PDF has ${totalPages} pages.`
      );
    }

    for (let i = start; i <= end; i++) {
      selected.push(i - 1);
    }
  }

  if (!selected.length) {
    throw new Error("No pages selected.");
  }

  if (new Set(selected).size !== selected.length) {
    throw new Error("Duplicate pages are not allowed.");
  }

  return selected;
}

// PDF.js requires browser-like canvas globals when rendering in Node.
function prepareCanvasEnvironment() {
  if (typeof globalThis.DOMMatrix === "undefined") {
    globalThis.DOMMatrix = DOMMatrix;
  }

  if (typeof globalThis.ImageData === "undefined") {
    globalThis.ImageData = ImageData;
  }

  if (typeof globalThis.Path2D === "undefined") {
    globalThis.Path2D = Path2D;
  }
}

async function openRenderablePdf(buffer) {
  prepareCanvasEnvironment();

  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
    useWorkerFetch: false,
    stopAtErrors: true,
  });

  try {
    const document = await task.promise;

    if (!document.numPages) {
      await task.destroy();
      throw new Error("This PDF does not contain any pages.");
    }

    return { task, document };
  } catch (err) {
    await task.destroy().catch(() => {});

    console.error("PDF.js loading error:", {
      name: err?.name,
      message: err?.message,
      stack: err?.stack,
    });

    if (err?.name === "PasswordException") {
      throw new Error(
        "This PDF is password-protected. Please upload an unlocked PDF."
      );
    }

    // Preserve the actual PDF.js error for debugging.
    throw new Error(
      `PDF rendering could not open this document: ${err?.message || "Unknown PDF.js error"}`
    );
  }
}

function getSafeScale(page, requestedScale) {
  const viewport = page.getViewport({ scale: requestedScale });
  const pixels = viewport.width * viewport.height;

  if (pixels <= MAX_PAGE_PIXELS) {
    return requestedScale;
  }

  return requestedScale * Math.sqrt(MAX_PAGE_PIXELS / pixels);
}

async function renderPdfPage(page, scale, format = "jpeg", quality = 0.9) {
  const safeScale = getSafeScale(page, scale);
  const viewport = page.getViewport({ scale: safeScale });

  const width = Math.max(1, Math.ceil(viewport.width));
  const height = Math.max(1, Math.ceil(viewport.height));

  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");

  if (format === "jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
  }

  const renderTask = page.render({
    canvasContext: context,
    viewport,
    background: "#ffffff",
  });

  try {
    await renderTask.promise;
  } catch (err) {
    console.error("PDF.js page rendering error:", err);
    throw new Error(
      `Unable to render PDF page ${page.pageNumber}: ${err?.message || "Rendering failed"}`
    );
  }

  const buffer =
    format === "png"
      ? canvas.toBuffer("image/png")
      : canvas.toBuffer("image/jpeg", quality);

  canvas.width = 1;
  canvas.height = 1;

  return { buffer, width, height };
}

async function addImageToPdf(pdf, buffer) {
  const png = await sharp(buffer, {
    limitInputPixels: 100_000_000,
  })
    .rotate()
    .png()
    .toBuffer();

  const image = await pdf.embedPng(png);
  const page = pdf.addPage([image.width, image.height]);

  page.drawImage(image, {
    x: 0,
    y: 0,
    width: image.width,
    height: image.height,
  });
}

async function imagesToPdf(files) {
  const pdf = await PDFDocument.create();

  for (const file of files) {
    if (!isImage(file)) {
      throw new Error(`${getFilename(file)} is not a supported image.`);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    await addImageToPdf(pdf, buffer);
  }

  return Buffer.from(await pdf.save({ useObjectStreams: true }));
}

async function mergeFiles(files) {
  const merged = await PDFDocument.create();

  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());

    if (isPdf(file)) {
      const source = await loadPdf(buffer);
      const pages = await merged.copyPages(source, source.getPageIndices());
      pages.forEach(page => merged.addPage(page));
    } else if (isImage(file)) {
      await addImageToPdf(merged, buffer);
    } else {
      throw new Error(`Unsupported file: ${getFilename(file)}`);
    }
  }

  return Buffer.from(await merged.save({ useObjectStreams: true }));
}

async function extractPages(buffer, range) {
  const source = await loadPdf(buffer);
  const indices = parsePageRange(range, source.getPageCount());
  const output = await PDFDocument.create();

  const pages = await output.copyPages(source, indices);
  pages.forEach(page => output.addPage(page));

  return Buffer.from(await output.save({ useObjectStreams: true }));
}

async function reorderPages(buffer, orderString) {
  const source = await loadPdf(buffer);
  const total = source.getPageCount();

  const order = orderString
    .split(",")
    .map(value => Number(value.trim()));

  if (
    order.length !== total ||
    order.some(
      page => !Number.isInteger(page) || page < 1 || page > total
    ) ||
    new Set(order).size !== total
  ) {
    throw new Error(
      `Enter every page exactly once. This PDF contains ${total} pages.`
    );
  }

  const output = await PDFDocument.create();

  const pages = await output.copyPages(
    source,
    order.map(page => page - 1)
  );

  pages.forEach(page => output.addPage(page));

  return Buffer.from(await output.save({ useObjectStreams: true }));
}

async function rotatePdf(buffer, angle) {
  if (![90, 180, 270].includes(angle)) {
    throw new Error("Rotation must be 90, 180 or 270 degrees.");
  }

  const pdf = await loadPdf(buffer);

  pdf.getPages().forEach(page => {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angle) % 360));
  });

  return Buffer.from(await pdf.save({ useObjectStreams: true }));
}

async function compressPdf(buffer, quality) {
  const profile = QUALITY_PROFILES[quality] || QUALITY_PROFILES.medium;
  const { task, document } = await openRenderablePdf(buffer);

  let output;

  try {
    if (document.numPages > MAX_RENDER_PAGES) {
      throw new Error(
        `Strong compression supports up to ${MAX_RENDER_PAGES} pages per PDF.`
      );
    }

    const compressed = await PDFDocument.create();

    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);

      try {
        const rendered = await renderPdfPage(
          page,
          profile.scale,
          "jpeg",
          profile.quality
        );

        const image = await compressed.embedJpg(rendered.buffer);
        const newPage = compressed.addPage([
          rendered.width,
          rendered.height,
        ]);

        newPage.drawImage(image, {
          x: 0,
          y: 0,
          width: rendered.width,
          height: rendered.height,
        });
      } finally {
        page.cleanup();
      }
    }

    output = Buffer.from(
      await compressed.save({ useObjectStreams: true })
    );
  } finally {
    await task.destroy().catch(() => {});
  }

  if (output.length >= buffer.length) {
    return { buffer, reduced: false };
  }

  return { buffer: output, reduced: true };
}

async function pdfToImages(buffer, range, format) {
  if (!["jpg", "png"].includes(format)) {
    throw new Error("Choose JPG or PNG as the output format.");
  }

  const { task, document } = await openRenderablePdf(buffer);
  const zip = new JSZip();

  try {
    const indices = parsePageRange(range, document.numPages);

    if (indices.length > MAX_RENDER_PAGES) {
      throw new Error(
        `You can convert up to ${MAX_RENDER_PAGES} pages at a time.`
      );
    }

    const extension = format === "png" ? "png" : "jpg";

    for (const index of indices) {
      const page = await document.getPage(index + 1);

      try {
        const rendered = await renderPdfPage(
          page,
          1.5,
          format === "png" ? "png" : "jpeg",
          0.9
        );

        const pageName =
          `page-${String(index + 1).padStart(3, "0")}.${extension}`;

        zip.file(pageName, rendered.buffer);
      } finally {
        page.cleanup();
      }
    }

    return await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
  } finally {
    await task.destroy().catch(() => {});
  }
}


// ============================================
// PDF ACTIVITY ALERT API
// ============================================

export async function POST(request) {
  const requestHeaders = request.headers;
  const userAgent = requestHeaders.get("user-agent") || "";

  const activity = {
    tool: "PDF Tool",
    event: "tool_failed",
    country: requestHeaders.get("x-vercel-ip-country") || "Unknown",
    ip:
      requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      requestHeaders.get("x-real-ip") ||
      "Unknown",
    timezone: null,
    localTime: null,
    browser: /Edg/i.test(userAgent)
      ? "Edge"
      : /Chrome/i.test(userAgent)
        ? "Chrome"
        : /Firefox/i.test(userAgent)
          ? "Firefox"
          : /Safari/i.test(userAgent)
            ? "Safari"
            : "Unknown",
    os: /Windows/i.test(userAgent)
      ? "Windows"
      : /Android/i.test(userAgent)
        ? "Android"
        : /iPhone|iPad/i.test(userAgent)
          ? "iOS"
          : /Macintosh/i.test(userAgent)
            ? "macOS"
            : /Linux/i.test(userAgent)
              ? "Linux"
              : "Unknown",
    conversion: "Unknown",
    status: "failed",
    error_desc: null,
  };

  // Send one failure alert and return the original API error response.
  async function fail(message, status = 400) {
    activity.event = "tool_failed";
    activity.status = "failed";
    activity.error_desc = message;

    await captureActivity(activity);

    return error(message, status);
  }

  try {
    const formData = await request.formData();

    const operation = String(formData.get("operation") || "");

    activity.conversion = operation || "Unknown";

    // Frontend-provided visitor timezone and local time.
    const timezone = formData.get("timezone");
    const localTime = formData.get("localTime");

    activity.timezone =
      typeof timezone === "string" ? timezone.slice(0, 100) : null;

    activity.localTime =
      typeof localTime === "string" ? localTime.slice(0, 100) : null;

    const pageRange = String(formData.get("pageRange") || "");
    const pageOrder = String(formData.get("pageOrder") || "");
    const rotation = Number(formData.get("rotation") || 90);
    const quality = String(formData.get("quality") || "medium");
    const imageFormat = String(formData.get("imageFormat") || "jpg");

    const files = formData.getAll("files");

    if (!files.length) {
      return await fail("Please upload at least one file.");
    }

    if (files.length > MAX_FILES) {
      return await fail(`Maximum ${MAX_FILES} files allowed.`);
    }

    const totalSize = files.reduce(
      (total, file) => total + (Number(file.size) || 0),
      0
    );

    // Compression has a separate 3 MB limit.
    if (operation === "compress") {
      if (files.length !== 1 || !isPdf(files[0])) {
        return await fail("Upload exactly one PDF for compression.");
      }

      if (totalSize > MAX_COMPRESSION_SIZE) {
        return await fail(
          "PDF compression supports a maximum upload size of 3 MB."
        );
      }
    } else if (totalSize > MAX_TOTAL_SIZE) {
      return await fail(
        "The combined upload size cannot exceed 10 MB."
      );
    }

    for (const file of files) {
      if (typeof file.arrayBuffer !== "function") {
        return await fail("Invalid uploaded file.");
      }

      if (file.size === 0) {
        return await fail(`${getFilename(file)} is empty.`);
      }

      if (file.size > MAX_FILE_SIZE) {
        return await fail(
          `${getFilename(file)} exceeds the 10 MB per-file limit.`
        );
      }
    }

    let output;
    let filename = "converted-document.pdf";
    let contentType = "application/pdf";
    const headers = {};

    switch (operation) {
      case "images":
        if (files.some(file => !isImage(file))) {
          return await fail(
            "Images to PDF accepts supported image files only."
          );
        }

        output = await imagesToPdf(files);
        filename = "images-to-pdf.pdf";
        break;

      case "merge":
        if (files.length < 2) {
          return await fail("Upload at least two files to merge.");
        }

        if (files.some(file => !isPdf(file) && !isImage(file))) {
          return await fail(
            "Merge accepts PDF files and supported images only."
          );
        }

        output = await mergeFiles(files);
        filename = "merged-document.pdf";
        break;

      case "split": {
        if (files.length !== 1 || !isPdf(files[0])) {
          return await fail("Upload exactly one PDF.");
        }

        if (!pageRange.trim()) {
          return await fail("Enter the pages you want to extract.");
        }

        const buffer = Buffer.from(await files[0].arrayBuffer());
        output = await extractPages(buffer, pageRange);
        filename = "extracted-pages.pdf";
        break;
      }

      case "reorder": {
        if (files.length !== 1 || !isPdf(files[0])) {
          return await fail("Upload exactly one PDF.");
        }

        if (!pageOrder.trim()) {
          return await fail("Enter the new page sequence.");
        }

        const buffer = Buffer.from(await files[0].arrayBuffer());
        output = await reorderPages(buffer, pageOrder);
        filename = "reordered-document.pdf";
        break;
      }

      case "rotate": {
        if (files.length !== 1 || !isPdf(files[0])) {
          return await fail("Upload exactly one PDF.");
        }

        const buffer = Buffer.from(await files[0].arrayBuffer());
        output = await rotatePdf(buffer, rotation);
        filename = "rotated-document.pdf";
        break;
      }

      case "compress": {
        const buffer = Buffer.from(await files[0].arrayBuffer());
        const result = await compressPdf(buffer, quality);

        output = result.buffer;
        filename = result.reduced
          ? "compressed-document.pdf"
          : "original-document.pdf";

        headers["X-Original-Size"] = String(buffer.length);
        headers["X-Output-Size"] = String(output.length);
        headers["X-Compression-Reduced"] = String(result.reduced);
        break;
      }

      case "pdf-to-image": {
        if (files.length !== 1 || !isPdf(files[0])) {
          return await fail("Upload exactly one PDF.");
        }

        const buffer = Buffer.from(await files[0].arrayBuffer());
        output = await pdfToImages(buffer, pageRange, imageFormat);

        filename = "pdf-images.zip";
        contentType = "application/zip";
        break;
      }

      default:
        return await fail("Unknown PDF operation.");
    }

    // Successful processing: send one completion alert.
    activity.event = "tool_completed";
    activity.status = "success";
    activity.error_desc = null;

    await captureActivity(activity);

    return new Response(new Uint8Array(output), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(output.length),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...headers,
      },
    });

  } catch (err) {
    console.error("PDF processing error:", err);

    return await fail(
      err?.message || "Unable to process this document.",
      422
    );
  }
}