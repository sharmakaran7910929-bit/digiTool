
"use client";

import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { FileCheck2 } from "lucide-react";

// ============================================================
// IMAGE TO PDF
// Dedicated browser-based image-to-PDF converter.
//
// Responsibilities:
// 1. Receive selected images from main.jsx.
// 2. Decode images using browser APIs.
// 3. Convert images into JPEG format.
// 4. Generate PDF pages.
// 5. Return the final PDF Blob to main.jsx.
//
// File selection and configuration remain in main.jsx.
// ============================================================


// ============================================================
// PDF PAGE SIZES
// Dimensions are measured in PDF points.
// 72 points = 1 inch.
// ============================================================

const PAGE_SIZES = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
};


// ============================================================
// IMAGE LOADER
// Decodes an image using browser APIs.
// ============================================================

async function loadImage(file) {

  // Prefer modern browser image decoding.
  if (typeof createImageBitmap === "function") {
    return await createImageBitmap(file);
  }

  // Fallback for browsers without createImageBitmap.
  return new Promise((resolve, reject) => {

    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {

      URL.revokeObjectURL(url);

      reject(
        new Error(`Unable to read image: ${file.name}`)
      );

    };

    image.src = url;

  });

}


// ============================================================
// IMAGE PROCESSOR
// Converts decoded images into JPEG binary data.
//
// Transparent backgrounds are replaced with white.
// JPEG encoding uses the browser's default quality.
// ============================================================

async function imageToJpeg(image) {

  const width = image.width;
  const height = image.height;

  if (!width || !height) {
    throw new Error("Invalid image dimensions.");
  }

  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", {
    alpha: false,
  });

  if (!context) {
    throw new Error("Unable to initialize image processing.");
  }

  // Apply white background.
  context.fillStyle = "#ffffff";

  context.fillRect(
    0,
    0,
    width,
    height
  );

  // Draw original image onto canvas.
  context.drawImage(
    image,
    0,
    0,
    width,
    height
  );

  // Export canvas as JPEG.
  // No user-configurable quality setting.
  const blob = await new Promise((resolve, reject) => {

    canvas.toBlob(
      (result) => {

        if (result) {
          resolve(result);
        } else {
          reject(
            new Error("Image encoding failed.")
          );
        }

      },
      "image/jpeg"
    );

  });

  // Convert JPEG Blob into binary data.
  return new Uint8Array(
    await blob.arrayBuffer()
  );

}


// ============================================================
// PDF PAGE DIMENSIONS
//
// Supported page sizes:
// A4, Letter, Legal
//
// Supported orientations:
// Portrait, Landscape, Auto
//
// Images automatically fit the complete page.
// No additional margins are applied.
// ============================================================

function getPageDimensions(
  imageWidth,
  imageHeight,
  options = {}
) {

  const { pageSize = "a4", orientation = "auto" } = options;


  // Get selected page dimensions.
  const [baseWidth, baseHeight] =
    PAGE_SIZES[pageSize] || PAGE_SIZES.a4;

  let pageWidth = baseWidth;
  let pageHeight = baseHeight;


  // Detect original image orientation.
  const isLandscape = imageWidth > imageHeight;


  // Determine PDF page orientation.
  const shouldLandscape =
    orientation === "landscape" ||
    (orientation === "auto" && isLandscape);


  // Swap dimensions when required.
  if (
    (shouldLandscape && pageWidth < pageHeight) ||
    (!shouldLandscape && pageWidth > pageHeight)
  ) {

    [pageWidth, pageHeight] = [
      pageHeight,
      pageWidth,
    ];

  }


  // Available area is the complete PDF page.
  const availableWidth = pageWidth;
  const availableHeight = pageHeight;


  // Calculate scaling while preserving aspect ratio.
  const scale = Math.min(
    availableWidth / imageWidth,
    availableHeight / imageHeight
  );


  return {

    pageWidth,
    pageHeight,

    drawWidth: imageWidth * scale,
    drawHeight: imageHeight * scale,

  };

}


// ============================================================
// MAIN PDF GENERATION
// Creates one PDF page for every selected image.
// ============================================================

async function generateImagePdf(files, options = {}) {

  if (!files || files.length === 0) {
    throw new Error("Please select at least one image.");
  }


  // Create a new PDF document.
  const pdfDoc = await PDFDocument.create();


  // PDF metadata.
  pdfDoc.setTitle("Images to PDF");
  pdfDoc.setCreator("DigiTool");
  pdfDoc.setProducer("DigiTool PDF Converter");
  pdfDoc.setCreationDate(new Date());


  // Process images sequentially.
  for (let index = 0; index < files.length; index++) {

    const file = files[index];

    // Decode original image.
    const image = await loadImage(file);

    try {

      // Convert image into JPEG binary data.
      const jpegBytes = await imageToJpeg(image);


      // Embed JPEG into PDF.
      const embeddedImage = await pdfDoc.embedJpg(
        jpegBytes
      );


      // Calculate PDF page dimensions.
      const {
        pageWidth,
        pageHeight,
        drawWidth,
        drawHeight,
      } = getPageDimensions(
        embeddedImage.width,
        embeddedImage.height,
        options
      );


      // Create PDF page.
      const page = pdfDoc.addPage([
        pageWidth,
        pageHeight,
      ]);


      // Center image horizontally and vertically.
      const x = (pageWidth - drawWidth) / 2;
      const y = (pageHeight - drawHeight) / 2;


      // Draw image on PDF page.
      page.drawImage(embeddedImage, {

        x,
        y,

        width: drawWidth,
        height: drawHeight,

      });


    } finally {

      // Release decoded image memory.
      if (typeof image.close === "function") {
        image.close();
      }

    }

  }


  // Generate final PDF bytes.
  const pdfBytes = await pdfDoc.save({
    useObjectStreams: true,
  });


  // Return browser-compatible PDF Blob.
  return new Blob(
    [pdfBytes],
    {
      type: "application/pdf",
    }
  );

}


// ============================================================
// REACT COMPONENT
// Handles conversion state and parent communication.
// ============================================================

export default function ImageToPdf({

  files = [],

  options = {},

  onComplete,

  onError,

  LoadingComponent,

}) {

  const [processing, setProcessing] = useState(false);


  // ==========================================================
  // CONVERSION HANDLER
  // ==========================================================

  const handleConvert = async () => {

    if (processing) {
      return;
    }


    if (!files.length) {

      onError?.("Please select images first.");

      return;

    }


    setProcessing(true);


    try {

      // Generate PDF.
      const pdfBlob = await generateImagePdf(
        files,
        options
      );


      // Return generated PDF to parent component.
      onComplete?.({

        blob: pdfBlob,

        filename: "digitool-images-to-pdf.pdf",

        pages: files.length,

        size: pdfBlob.size,

      });


    } catch (error) {

      console.error(
        "Image to PDF conversion error:",
        error
      );


      onError?.(
        error.message ||
        "Unable to convert images to PDF."
      );


    } finally {

      setProcessing(false);

    }

  };


  // ==========================================================
  // CENTRALIZED LOADING COMPONENT
  // ==========================================================

  if (processing && LoadingComponent) {

    return (
      <LoadingComponent
        title="Converting Images to PDF"
        description="Your images are being converted into a single PDF document."
        step="Generating PDF pages..."
      />
    );

  }


  // ==========================================================
  // CONVERSION BUTTON
  // ==========================================================

  return (

    <button

      type="button"

      onClick={handleConvert}

      disabled={processing || files.length === 0}

      className="
        w-full flex items-center justify-center gap-2
        rounded-xl px-5 py-3.5
        bg-blue-600 hover:bg-blue-500
        text-white font-semibold
        disabled:opacity-50 disabled:cursor-not-allowed
        transition-all duration-200
      "

    >

      <FileCheck2 className="w-5 h-5" />

      Convert Images to PDF

    </button>

  );

}
