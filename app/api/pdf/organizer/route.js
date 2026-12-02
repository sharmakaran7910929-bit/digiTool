
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import mammoth from "mammoth";
import WordExtractor from "word-extractor";

export const maxDuration = 60;

const MAX_PDF_SIZE = 50 * 1024 * 1024;
const MAX_ADDED_FILE_SIZE = 20 * 1024 * 1024;
const MAX_FILES = 20;

const ALLOWED_EXTENSIONS = ["doc", "docx", "jpg", "jpeg", "png"];

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 45;
const FONT_SIZE = 10;
const LINE_HEIGHT = 15;

function getExtension(name) {
  return name.split(".").pop()?.toLowerCase() || "";
}

function sanitizeText(text) {
  // Standard PDF fonts have limited character support.
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[^\x09\x0A\x20-\x7E]/g, "?");
}

function wrapText(text, font, fontSize, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine
      ? `${currentLine} ${word}`
      : word;

    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      currentLine = candidate;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
      currentLine = "";
    }

    // Handle exceptionally long words.
    let remaining = word;

    while (
      remaining &&
      font.widthOfTextAtSize(remaining, fontSize) > maxWidth
    ) {
      let fitting = "";

      for (const character of remaining) {
        const candidatePart = fitting + character;

        if (
          font.widthOfTextAtSize(candidatePart, fontSize) > maxWidth
        ) {
          break;
        }

        fitting = candidatePart;
      }

      if (!fitting) {
        fitting = remaining[0];
      }

      lines.push(fitting);
      remaining = remaining.slice(fitting.length);
    }

    currentLine = remaining;
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

async function addTextDocument(pdfDoc, text, fileName) {
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const safeText = sanitizeText(text);

  const paragraphs = safeText
    .split(/\n/)
    .map((line) => line.trim());

  let page = null;
  let y = 0;

  function createPage() {
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;

    page.drawText(fileName, {
      x: MARGIN,
      y,
      size: 13,
      font: boldFont,
      color: rgb(0.12, 0.25, 0.45),
    });

    y -= 28;
  }

  createPage();

  for (const paragraph of paragraphs) {
    if (!paragraph) {
      y -= LINE_HEIGHT;
    } else {
      const lines = wrapText(
        paragraph,
        font,
        FONT_SIZE,
        PAGE_WIDTH - MARGIN * 2
      );

      for (const line of lines) {
        if (y < MARGIN) {
          createPage();
        }

        page.drawText(line, {
          x: MARGIN,
          y,
          size: FONT_SIZE,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });

        y -= LINE_HEIGHT;
      }

      y -= 5;
    }

    if (y < MARGIN) {
      createPage();
    }
  }
}

async function extractWordText(buffer, extension) {
  if (extension === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  if (extension === "doc") {
    const extractor = new WordExtractor();
    const document = await extractor.extract(buffer);

    return document.getBody();
  }

  throw new Error("Unsupported Word document format.");
}

async function addImagePage(pdfDoc, buffer, extension) {
  let image;

  if (extension === "png") {
    image = await pdfDoc.embedPng(buffer);
  } else {
    image = await pdfDoc.embedJpg(buffer);
  }

  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  const maxWidth = PAGE_WIDTH - MARGIN * 2;
  const maxHeight = PAGE_HEIGHT - MARGIN * 2;

  const scale = Math.min(
    maxWidth / image.width,
    maxHeight / image.height,
    1
  );

  const width = image.width * scale;
  const height = image.height * scale;

  page.drawImage(image, {
    x: (PAGE_WIDTH - width) / 2,
    y: (PAGE_HEIGHT - height) / 2,
    width,
    height,
  });
}

export async function POST(request) {
  try {
    const formData = await request.formData();

    const pdfFile = formData.get("pdf");

    if (!pdfFile || typeof pdfFile.arrayBuffer !== "function") {
      return Response.json(
        { error: "Please upload an existing PDF." },
        { status: 400 }
      );
    }

    if (!pdfFile.name?.toLowerCase().endsWith(".pdf")) {
      return Response.json(
        { error: "Invalid PDF file." },
        { status: 400 }
      );
    }

    if (pdfFile.size === 0 || pdfFile.size > MAX_PDF_SIZE) {
      return Response.json(
        { error: "PDF must be between 1 byte and 50 MB." },
        { status: 400 }
      );
    }

    const files = formData.getAll("files").filter(
      (file) => file && typeof file.arrayBuffer === "function"
    );

    if (files.length > MAX_FILES) {
      return Response.json(
        { error: `You can add a maximum of ${MAX_FILES} files.` },
        { status: 400 }
      );
    }

    const balancedCompression =
      formData.get("balancedCompression") === "true";

    let totalAddedSize = 0;

    for (const file of files) {
      const extension = getExtension(file.name);

      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        return Response.json(
          { error: `Unsupported file format: ${file.name}` },
          { status: 400 }
        );
      }

      if (file.size === 0 || file.size > MAX_ADDED_FILE_SIZE) {
        return Response.json(
          { error: `${file.name} must not exceed 20 MB.` },
          { status: 400 }
        );
      }

      totalAddedSize += file.size;
    }

    // Keep the combined additional uploads within 50 MB.
    if (totalAddedSize > MAX_PDF_SIZE) {
      return Response.json(
        { error: "Combined additional files must not exceed 50 MB." },
        { status: 413 }
      );
    }

    // Preserve the order selected in the frontend.
    const orderedFiles = files
      .map((file, originalIndex) => {
        const requestedOrder = Number(
          formData.get(`fileOrder[${originalIndex}]`)
        );

        return {
          file,
          originalIndex,
          order: Number.isInteger(requestedOrder)
            ? requestedOrder
            : originalIndex,
        };
      })
      .sort((a, b) => a.order - b.order);

    const pdfBuffer = Buffer.from(await pdfFile.arrayBuffer());

    const pdfDoc = await PDFDocument.load(pdfBuffer);

    // Append each selected document/image in its selected order.
    for (const item of orderedFiles) {
      const file = item.file;
      const extension = getExtension(file.name);

      const buffer = Buffer.from(await file.arrayBuffer());

      if (extension === "jpg" || extension === "jpeg" || extension === "png") {
        await addImagePage(pdfDoc, buffer, extension);
      } else if (extension === "doc" || extension === "docx") {
        const text = await extractWordText(buffer, extension);

        if (!text.trim()) {
          throw new Error(
            `${file.name} does not contain readable document text.`
          );
        }

        await addTextDocument(pdfDoc, text, file.name);
      }
    }

    // Save with PDF object streams for optimized serialization.
    const outputBytes = await pdfDoc.save({
      useObjectStreams: balancedCompression,
      addDefaultPage: false,
    });

    return new Response(outputBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="digitool-modified.pdf"',
        "Content-Length": String(outputBytes.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("PDF Manager V2 Error:", error);

    return Response.json(
      {
        error:
          error.message || "Unable to process your PDF. Please try again.",
      },
      { status: 500 }
    );
  }
}
