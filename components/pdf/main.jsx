
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  FileImage,
  FileText,
  Images,
  Scissors,
  Combine,
  RotateCw,
  Minimize2,
  Upload,
  X,
  Trash2,
  Download,
  CheckCircle2,
  AlertCircle,
  Plus,
  Settings2,
  FilePlus2,
} from "lucide-react";
import AddToPdf from "./add-to-pdf";

import ImageToPdf from "./image-to-pdf";
import * as pdfjsLib from "pdfjs-dist";
import TypingGradientText from "../TypingGradientText";
import PdfToImage from "./pdf-to-image";
import PdfLoading from "./pdf-loading";
import SplitPdf from "./split-pdf";
import MergePdf from "./merge-pdf";
import RotatePdf from "./rotate-pdf";
import CompressPdf from "./compress-pdf";
// PDF.js worker configuration.
// Worker file must exist inside the public directory.
pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";


// ============================================================
// TOOL CONFIGURATION
// ============================================================

const PDF_TOOLS = [
  {
    id: "images-to-pdf",
    title: "Images to PDF",
    description: "Convert multiple images into one PDF document.",
    icon: Images,
    category: "Image Conversion",
    accept: "image/*",
    multiple: true,
    fileType: "image",
  },
  {
    id: "pdf-to-images",
    title: "PDF to Images",
    description: "Convert PDF pages into individual images.",
    icon: FileImage,
    category: "PDF Conversion",
    accept: ".pdf,application/pdf",
    multiple: false,
    fileType: "pdf",
  },
  {
    id: "split-pdf",
    title: "Split PDF",
    description: "Extract selected pages or divide a PDF.",
    icon: Scissors,
    category: "PDF Organization",
    accept: ".pdf,application/pdf",
    multiple: false,
    fileType: "pdf",
  },
  {
    id: "merge-pdf",
    title: "Merge PDF",
    description: "Combine multiple PDF documents into one.",
    icon: Combine,
    category: "PDF Organization",
    accept: ".pdf,application/pdf",
    multiple: true,
    fileType: "pdf",
  },
  {
    id: "rotate-pdf",
    title: "Rotate PDF Pages",
    description: "Correct page orientation in your PDF.",
    icon: RotateCw,
    category: "PDF Organization",
    accept: ".pdf,application/pdf",
    multiple: false,
    fileType: "pdf",
  },
  {
    id: "compress-pdf",
    title: "Compress PDF",
    description: "Reduce PDF file size for easier sharing.",
    icon: Minimize2,
    category: "PDF Optimization",
    accept: ".pdf,application/pdf",
    multiple: false,
    fileType: "pdf",
  },{
  id: "add-to-pdf",
  title: "Add to Existing PDF",
description: "Insert Word documents and images into an existing PDF as additional pages.",  icon: FilePlus2,
  category: "PDF Organization",
  accept: ".pdf,application/pdf",
  multiple: false,
  fileType: "pdf",
},
];


// ============================================================
// ACCEPTED IMAGE FORMATS
// ============================================================

const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

const ACCEPTED_IMAGE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
];




// ============================================================
// HELPERS
// ============================================================

const formatBytes = (bytes) => {
  if (!bytes) return "0 KB";

  const units = ["B", "KB", "MB", "GB"];

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
};


const getFileExtension = (name) => {
  return name.slice(name.lastIndexOf(".")).toLowerCase();
};


const isValidImage = (file) => {
  const extension = getFileExtension(file.name);

  return (
    ACCEPTED_IMAGE_TYPES.includes(file.type) ||
    ACCEPTED_IMAGE_EXTENSIONS.includes(extension)
  );
};


const isValidPdf = (file) => {
  return (
    file.type === "application/pdf" ||
    getFileExtension(file.name) === ".pdf"
  );
};


// ============================================================
// TOOL SELECTOR
// ============================================================


function ToolSelector({ selectedTool, onSelect }) {
  const tools = [
    { id: "images-to-pdf", label: "Img to PDF", icon: FileImage },
    { id: "pdf-to-images", label: "PDF to Img", icon: Images },
    { id: "split-pdf", label: "Split PDF", icon: Scissors },
    { id: "merge-pdf", label: "Merge PDF", icon: Combine },
    { id: "rotate-pdf", label: "Rotate PDF", icon: RotateCw },
    { id: "compress-pdf", label: "Compress", icon: Minimize2 },
    { id: "add-to-pdf", label: "Add to PDF", icon: FilePlus2 },
  ];

  return (
    <div className="sticky top-0 z-50 -mx-4 px-4 sm:-mx-6 sm:px-6">
      <div className="border-y border-slate-700/70 bg-[#080d19]/95 shadow-lg backdrop-blur-xl">
        <div className="grid grid-cols-2 gap-2 py-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
          {tools.map((tool) => {
            const Icon = tool.icon;
            const active = selectedTool === tool.id;

            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelect(tool.id)}
                aria-pressed={active}
                className={`flex min-w-0 items-center justify-center gap-2 rounded-lg border px-2 py-3 text-xs font-medium transition-all duration-200 sm:text-sm ${
                  active
                    ? "border-blue-500/40 bg-blue-500/15 text-blue-400 shadow-sm shadow-blue-500/10"
                    : "border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" />
                <span className="truncate">{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}



// ============================================================
// IMAGE PREVIEW CARD
// ============================================================

function ImagePreviewCard({ item, index, onRemove }) {
  const [dimensions, setDimensions] = useState(null);

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1322] hover:border-blue-500/50 transition-all">

      <div className="relative aspect-[4/3] bg-[#080d19] overflow-hidden">

        <img
          src={item.previewUrl}
          alt={item.file.name}
          className="w-full h-full object-contain p-2"
          onLoad={(event) => {
            const image = event.currentTarget;

            setDimensions({
              width: image.naturalWidth,
              height: image.naturalHeight,
            });
          }}
        />

        <span className="absolute top-3 left-3 text-[10px] font-semibold px-2 py-1 rounded-lg bg-black/70 text-white">
          IMAGE {String(index + 1).padStart(2, "0")}
        </span>

        <button
          type="button"
          onClick={() => onRemove(item.id)}
          aria-label={`Remove ${item.file.name}`}
          className="absolute top-3 right-3 p-2 rounded-lg bg-black/70 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-red-500 transition-all"
        >
          <X className="w-4 h-4" />
        </button>

      </div>

      <div className="p-3">

        <p className="text-xs font-medium text-slate-200 truncate">
          {item.file.name}
        </p>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-[10px] text-slate-500">

          <span>{formatBytes(item.file.size)}</span>

          {dimensions && (
            <>
              <span>·</span>
              <span>
                {dimensions.width} × {dimensions.height}
              </span>
            </>
          )}

        </div>
      </div>
    </div>
  );
}


// ============================================================
// PDF PAGE THUMBNAIL
//
// Each PDF page is rendered separately using PDF.js.
//
// IntersectionObserver ensures that pages are rendered only
// when they are close to the visible browser area.
//
// This reduces unnecessary canvas rendering for large PDFs.
// ============================================================

function PdfPageThumbnail({ pdf, pageNumber }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  const [isNearViewport, setIsNearViewport] = useState(false);
  const [status, setStatus] = useState("waiting");

  // ----------------------------------------------------------
  // OBSERVE PAGE VISIBILITY
  // ----------------------------------------------------------

  useEffect(() => {
    const element = wrapperRef.current;

    if (!element) return;

    if (typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsNearViewport(entry.isIntersecting);
      },
      {
        root: null,
        rootMargin: "500px 0px",
        threshold: 0.01,
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);


  // ----------------------------------------------------------
  // RENDER PDF PAGE
  // ----------------------------------------------------------

  useEffect(() => {
    if (!isNearViewport) {
      setStatus("waiting");
      return;
    }

    let cancelled = false;
    let renderTask = null;
    let pageProxy = null;

    const renderPage = async () => {
      setStatus("loading");

      try {
        pageProxy = await pdf.getPage(pageNumber);

        if (cancelled) return;

        const canvas = canvasRef.current;

        if (!canvas) {
          setStatus("error");
          return;
        }

        // Original PDF page dimensions.
        const baseViewport = pageProxy.getViewport({
          scale: 1,
        });

        // Calculate thumbnail scale.
        const scale = Math.min(
          260 / baseViewport.width,
          360 / baseViewport.height,
          0.55
        );

        const viewport = pageProxy.getViewport({
          scale,
        });

        // Set actual canvas resolution.
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));

        const context = canvas.getContext("2d", {
          alpha: false,
        });

        if (!context) {
          throw new Error("Unable to create PDF preview canvas.");
        }

        renderTask = pageProxy.render({
          canvasContext: context,
          viewport,
        });

        await renderTask.promise;

        if (!cancelled) {
          setStatus("ready");
        }

      } catch (error) {
        if (
          !cancelled &&
          error?.name !== "RenderingCancelledException"
        ) {
          console.error(
            `Unable to render PDF page ${pageNumber}:`,
            error
          );

          setStatus("error");
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;

      if (renderTask) {
        renderTask.cancel();
      }

      // Release canvas memory.
      const canvas = canvasRef.current;

      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };

  }, [pdf, pageNumber, isNearViewport]);


  return (
    <div
      ref={wrapperRef}
      className="relative min-h-[220px] rounded-lg bg-white overflow-hidden flex items-center justify-center"
    >

      <canvas
        ref={canvasRef}
        aria-label={`Preview of PDF page ${pageNumber}`}
        className="block w-full h-auto"
      />

      {status !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100">

          {status === "error" ? (
            <span className="px-3 text-center text-xs text-red-500">
              Preview unavailable
            </span>
          ) : (
            <span className="text-xs text-slate-500">
              {status === "waiting"
                ? "Page preview"
                : "Rendering page..."}
            </span>
          )}

        </div>
      )}

    </div>
  );
}


// ============================================================
// PDF PAGE GALLERY
//
// One PDF document can contain multiple pages.
//
// Instead of using an iframe or traditional PDF slider,
// every page is displayed as an individual thumbnail.
//
// Each uploaded PDF gets its own gallery.
// ============================================================

function PdfPageGallery({ item, index, onRemove }) {
  const [pdf, setPdf] = useState(null);
  const [status, setStatus] = useState("loading");

  // ----------------------------------------------------------
  // LOAD PDF DOCUMENT
  // ----------------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    let loadingTask = null;

    const loadPdf = async () => {
      try {
        const fileBuffer = await item.file.arrayBuffer();

        if (cancelled) return;

        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(fileBuffer),
        });

        const loadedPdf = await loadingTask.promise;

        if (cancelled) {
          await loadedPdf.destroy();
          return;
        }

        setPdf(loadedPdf);
        setStatus("ready");

      } catch (error) {
        if (!cancelled) {
          console.error("PDF preview loading error:", error);
          setStatus("error");
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;

      if (loadingTask) {
        loadingTask.destroy();
      }

      if (pdf) {
        pdf.destroy();
      }
    };

  }, [item.file]);


  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1322]">

      {/* DOCUMENT HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">

        <div className="flex min-w-0 items-center gap-3">

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10">
            <FileText className="h-5 w-5 text-red-400" />
          </div>

          <div className="min-w-0">

            <p className="truncate text-sm font-medium text-white">
              {item.file.name}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              PDF {String(index + 1).padStart(2, "0")}
              {" · "}
              {formatBytes(item.file.size)}
              {pdf ? ` · ${pdf.numPages} pages` : ""}
            </p>

          </div>
        </div>

        <button
          type="button"
          onClick={() => onRemove(item.id)}
          aria-label={`Remove ${item.file.name}`}
          className="shrink-0 rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400"
        >
          <X className="h-4 w-4" />
        </button>

      </div>


      {/* PAGE GALLERY */}

      <div className="p-4 sm:p-5">

        {status === "loading" && (
  <PdfLoading
    title="Preparing PDF Preview"
    description="Loading your PDF and preparing individual page previews."
    step="Reading PDF document..."
  />
)}

        {status === "error" && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-8 text-center">

            <AlertCircle className="mx-auto mb-2 h-6 w-6 text-red-400" />

            <p className="text-sm text-red-300">
              Unable to generate this PDF preview.
            </p>

            <p className="mt-1 text-xs text-slate-500">
              The file may be damaged, password-protected, or unsupported.
            </p>

          </div>
        )}

        {status === "ready" && pdf && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">

            {Array.from(
              { length: pdf.numPages },
              (_, pageIndex) => pageIndex + 1
            ).map((pageNumber) => (

              <article
                key={`${item.id}-page-${pageNumber}`}
                className="min-w-0 rounded-xl border border-slate-800 bg-[#111a2b] p-2 transition-colors hover:border-blue-500/50"
              >

                <PdfPageThumbnail
                  pdf={pdf}
                  pageNumber={pageNumber}
                />

                <div className="flex items-center justify-between gap-2 px-1 pt-3">

                  <span className="text-xs font-medium text-slate-200">
                    Page {pageNumber}
                  </span>

                  <span className="text-[10px] text-slate-500">
                    {pageNumber} / {pdf.numPages}
                  </span>

                </div>

              </article>

            ))}

          </div>
        )}

      </div>
    </section>
  );
}


// ============================================================
// INPUT PREVIEW WORKSPACE
// ============================================================

function InputPreview({
  files,
  fileType,
  onRemove,
  onAddMore,
  onClear,
}) {
  const totalSize = files.reduce(
    (total, item) => total + item.file.size,
    0
  );

  return (
    <section className="mt-8 rounded-2xl border border-slate-800 bg-[#111a2b] overflow-hidden">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4 p-5 border-b border-slate-800">

        <div>

          <div className="flex items-center gap-2">

            {fileType === "image" ? (
              <Images className="w-5 h-5 text-blue-400" />
            ) : (
              <FileText className="w-5 h-5 text-blue-400" />
            )}

            <h2 className="font-semibold text-white">
              {fileType === "image"
                ? "Image Workspace"
                : "PDF Workspace"}
            </h2>

          </div>

          <p className="text-xs text-slate-400 mt-1">
            {files.length} {files.length === 1 ? "file" : "files"}
            {" · "}
            {formatBytes(totalSize)}
          </p>

        </div>

        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-2 text-xs text-red-400 hover:text-red-300 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Clear All
        </button>

      </div>


      {/* PREVIEW GRID */}

      <div className="p-4 sm:p-5">

        <div
          className={
            fileType === "image"
              ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3"
              : "grid grid-cols-1 gap-5"
          }
        >

          {files.map((item, index) => (

            fileType === "image" ? (
              <ImagePreviewCard
                key={item.id}
                item={item}
                index={index}
                onRemove={onRemove}
              />
            ) : (
              <PdfPageGallery
                key={item.id}
                item={item}
                index={index}
                onRemove={onRemove}
              />
            )

          ))}

        </div>

      </div>


      {/* ADD MORE */}

      <div className="px-5 py-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">

        <p className="text-xs text-slate-500">
          {fileType === "image"
            ? "Add more images to your document."
            : "Add more PDF documents if this operation supports multiple files."}
        </p>

        <button
          type="button"
          onClick={onAddMore}
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-400 hover:text-blue-300"
        >
          <Plus className="w-4 h-4" />
          Add More Files
        </button>

      </div>

    </section>
  );
}


// ============================================================
// IMAGE TO PDF SETTINGS
// ============================================================

function ImagePdfSettings({ options, updateOption }) {
  return (
    <section className="mt-8 rounded-2xl border border-slate-800 bg-[#111a2b] p-5 sm:p-6">

      <div className="flex items-center gap-2 mb-6">

        <Settings2 className="w-5 h-5 text-blue-400" />

        <h2 className="font-semibold text-lg text-white">
          PDF Settings
        </h2>

      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

        <div>

          <label className="block text-sm font-medium text-slate-300 mb-2">
            Page Size
          </label>

          <select
            value={options.pageSize}
            onChange={(event) =>
              updateOption("pageSize", event.target.value)
            }
            className="w-full bg-[#0b1322] border border-slate-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
          >
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
            <option value="legal">US Legal</option>
          </select>

        </div>

        <div>

          <label className="block text-sm font-medium text-slate-300 mb-2">
            Page Orientation
          </label>

          <select
            value={options.orientation}
            onChange={(event) =>
              updateOption("orientation", event.target.value)
            }
            className="w-full bg-[#0b1322] border border-slate-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
          >
            <option value="auto">Automatic</option>
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>

        </div>

      </div>

      <p className="text-xs text-slate-500 mt-5">
        Images are converted locally in your browser. Original image files
        are not uploaded to our conversion server.
      </p>

    </section>
  );
}


// ============================================================
// MAIN PDF COMPONENT
// ============================================================

export default function PDFMain({ toolComponents = {} }) {
  const fileInputRef = useRef(null);
  const filesRef = useRef([]);

  // ----------------------------------------------------------
  // SELECTED TOOL
  // ----------------------------------------------------------

  const [selectedTool, setSelectedTool] = useState("images-to-pdf");

  // ----------------------------------------------------------
  // FILE MANAGEMENT
  // ----------------------------------------------------------

  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);

  // ----------------------------------------------------------
  // IMAGE TO PDF OPTIONS
  // ----------------------------------------------------------

  const [options, setOptions] = useState({
    pageSize: "a4",
    orientation: "auto",
  });

  // ----------------------------------------------------------
  // OUTPUT MANAGEMENT
  // ----------------------------------------------------------

  const [output, setOutput] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // ----------------------------------------------------------
  // CURRENT TOOL CONFIGURATION
  // ----------------------------------------------------------

  const activeTool = useMemo(
    () => PDF_TOOLS.find((tool) => tool.id === selectedTool),
    [selectedTool]
  );

  // ----------------------------------------------------------
  // KEEP FILE REF UPDATED
  // ----------------------------------------------------------

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  // ----------------------------------------------------------
  // CLEANUP PREVIEW URLS ON UNMOUNT
  // ----------------------------------------------------------

  useEffect(() => {
    return () => {
      filesRef.current.forEach((item) => {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  // ----------------------------------------------------------
  // CLEANUP OUTPUT URL
  // ----------------------------------------------------------

  useEffect(() => {
    if (!output?.url) return;

    return () => {
      URL.revokeObjectURL(output.url);
    };
  }, [output]);

  // ----------------------------------------------------------
  // RESET OUTPUT
  // ----------------------------------------------------------

  const resetOutput = () => {
    setOutput(null);
    setError("");
    setSuccess(false);
  };

  // ----------------------------------------------------------
  // TOOL SELECTION
  // ----------------------------------------------------------

  const selectTool = (toolId) => {
    if (toolId === selectedTool) return;

    filesRef.current.forEach((item) => {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });

    setSelectedTool(toolId);
    setFiles([]);
    resetOutput();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // ----------------------------------------------------------
  // ADD FILES
  // ----------------------------------------------------------

 const addFiles = (incomingFiles) => {
  const selected = Array.from(incomingFiles || []);

  if (!selected.length) return;

  resetOutput();

  const validFiles = [];
  const rejectedFiles = [];

  // ----------------------------------------------------------
  // VALIDATE FILE TYPES
  // ----------------------------------------------------------

  selected.forEach((file) => {
    let supported = false;

    if (activeTool.fileType === "image") {
      supported = isValidImage(file);
    }

    if (activeTool.fileType === "pdf") {
      supported = isValidPdf(file);
    }

    if (supported && file.size > 0) {
      validFiles.push(file);
    } else {
      rejectedFiles.push(file.name);
    }
  });

  // ----------------------------------------------------------
  // CHECK EXISTING FILES AND PREVENT DUPLICATES
  // ----------------------------------------------------------

  const existingFiles = filesRef.current;

  const existingKeys = new Set(
    existingFiles.map(
      (item) =>
        `${item.file.name}-${item.file.size}-${item.file.lastModified}`
    )
  );

  const uniqueFiles = [];

  validFiles.forEach((file) => {
    const key = `${file.name}-${file.size}-${file.lastModified}`;

    if (existingKeys.has(key)) {
      return;
    }

    existingKeys.add(key);
    uniqueFiles.push(file);
  });

  // ----------------------------------------------------------
  // ENFORCE SINGLE-FILE / MULTIPLE-FILE LIMIT
  // ----------------------------------------------------------

  let acceptedFiles = uniqueFiles;

  if (!activeTool.multiple) {
    const remainingSlots = Math.max(
      0,
      1 - existingFiles.length
    );

    if (uniqueFiles.length > remainingSlots) {
      rejectedFiles.push(
        ...uniqueFiles
          .slice(remainingSlots)
          .map((file) => file.name)
      );
    }

    acceptedFiles = uniqueFiles.slice(0, remainingSlots);
  }

  // ----------------------------------------------------------
  // ADD ACCEPTED FILES
  // ----------------------------------------------------------

  if (acceptedFiles.length > 0) {
    setFiles((previous) => {
      const previousKeys = new Set(
        previous.map(
          (item) =>
            `${item.file.name}-${item.file.size}-${item.file.lastModified}`
        )
      );

      const newItems = [];

      acceptedFiles.forEach((file) => {
        const key = `${file.name}-${file.size}-${file.lastModified}`;

        // Final duplicate check against the latest state.
        if (previousKeys.has(key)) return;

        previousKeys.add(key);

        newItems.push({
          id:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2)}`,

          file,

          // Only images need object URLs for preview.
          // PDFs are rendered directly through PDF.js.
          previewUrl:
            activeTool.fileType === "image"
              ? URL.createObjectURL(file)
              : null,
        });
      });

      return [...previous, ...newItems];
    });
  }

  // ----------------------------------------------------------
  // SHOW REJECTED FILES
  // ----------------------------------------------------------

  if (rejectedFiles.length > 0) {
    setError(
      `Unsupported files, duplicate files, or files exceeding this tool's file limit: ${rejectedFiles.join(", ")}`
    );
  }
};

  // ----------------------------------------------------------
  // FILE INPUT HANDLER
  // ----------------------------------------------------------

  const handleFileChange = (event) => {
    addFiles(event.target.files);

    // Allow selecting the same file again.
    event.target.value = "";
  };

  // ----------------------------------------------------------
  // DRAG AND DROP
  // ----------------------------------------------------------

  const handleDragOver = (event) => {
    event.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();

    if (!event.currentTarget.contains(event.relatedTarget)) {
      setDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    addFiles(event.dataTransfer.files);
  };

  // ----------------------------------------------------------
  // REMOVE FILE
  // ----------------------------------------------------------

  const removeFile = (id) => {
    resetOutput();

    const removedItem = filesRef.current.find(
      (item) => item.id === id
    );

    if (removedItem?.previewUrl) {
      URL.revokeObjectURL(removedItem.previewUrl);
    }

    setFiles((previous) =>
      previous.filter((item) => item.id !== id)
    );
  };

  // ----------------------------------------------------------
  // CLEAR ALL FILES
  // ----------------------------------------------------------

  const clearFiles = () => {
    filesRef.current.forEach((item) => {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });

    setFiles([]);
    resetOutput();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // ----------------------------------------------------------
  // UPDATE SETTINGS
  // ----------------------------------------------------------

  const updateOption = (key, value) => {
    setOptions((previous) => ({
      ...previous,
      [key]: value,
    }));

    resetOutput();
  };

  //---------------------------
// Reporting
  //---------------------------
  const reportPdfActivity = (event, errorMessage = null) => {
  const timezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Unknown";

  const localTime = new Date().toLocaleString();

  fetch("/api/pdf-activity", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    keepalive: true,
    body: JSON.stringify({
      event,
      conversion: activeTool?.title || "Unknown",
      timezone,
      localTime,
      error_desc: errorMessage,
    }),
  }).catch((error) => {
    // Never interrupt the PDF operation if reporting fails.
    console.error("PDF activity reporting failed:", error);
  });
};
  // ----------------------------------------------------------
  // CHILD COMPONENT SUCCESS CALLBACK
  // ----------------------------------------------------------

  const handleComplete = (result) => {
    const url = URL.createObjectURL(result.blob);

    setOutput({
      ...result,
      url,
    });

    setError("");
    setSuccess(true);
      reportPdfActivity("tool_completed");

  };

  // ----------------------------------------------------------
  // CHILD COMPONENT ERROR CALLBACK
  // ----------------------------------------------------------

  const handleError = (message) => {
    setOutput(null);
    setSuccess(false);
    setError(message);
      reportPdfActivity("tool_failed", message);

  };

  // ----------------------------------------------------------
  // DOWNLOAD OUTPUT
  // ----------------------------------------------------------

 const downloadOutput = () => {
  if (!output?.blob) return;

  // Create a fresh URL for this download.
  const downloadUrl = URL.createObjectURL(output.blob);

 const filename = output.filename || "download";

  const link = document.createElement("a");

  link.href = downloadUrl;
  link.download = filename;
  link.style.display = "none";

  document.body.appendChild(link);
  link.click();
  link.remove();

  // Release the temporary URL after the download starts.
  window.setTimeout(() => {
    URL.revokeObjectURL(downloadUrl);
  }, 1000);
};

  // ----------------------------------------------------------
  // SELECTED CHILD COMPONENT
  // ----------------------------------------------------------

  const childComponents = {
  "images-to-pdf": ImageToPdf,
  "pdf-to-images": PdfToImage,
  "split-pdf": SplitPdf,
  "merge-pdf": MergePdf,
"rotate-pdf": RotatePdf,
  "compress-pdf": CompressPdf,
"add-to-pdf": AddToPdf,
  ...toolComponents,
};

  const ActiveComponent = childComponents[selectedTool];

  // ----------------------------------------------------------
  // TOTAL FILE SIZE
  // ----------------------------------------------------------

  const totalSize = files.reduce(
    (total, item) => total + item.file.size,
    0
  );


  // ==========================================================
  // USER INTERFACE
  // ==========================================================

  return (
    <div className="w-full min-h-screen bg-[#080d19] text-white">

      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6">

        {/* HEADER */}

        <div className="mb-9">

          <div className="flex items-center gap-3 mb-3">

            <div className="w-12 h-12 rounded-xl bg-blue-500/15 border border-blue-500/20 flex items-center justify-center">
              <FileText className="w-6 h-6 text-blue-400" />
            </div>

            <div>

              <h1 className="text-2xl sm:text-3xl font-bold">
                PDF Converter
              </h1>

              <p className="text-sm text-slate-400 mt-1">
                A complete workspace for your PDF operations.
              </p>

            </div>

          </div>

        </div>


        {/* TOOL SELECTOR */}

        <ToolSelector
          selectedTool={selectedTool}
          onSelect={selectTool}
        />


        {/* SELECTED TOOL INTRODUCTION */}

        <section className="mb-6 rounded-2xl border border-blue-500/20 bg-gradient-to-r from-blue-500/10 via-[#111a2b] to-[#111a2b] p-5">

          <div className="flex items-start gap-4">

            <div className="w-12 h-12 shrink-0 rounded-xl bg-blue-500/15 flex items-center justify-center">
              <activeTool.icon className="w-6 h-6 text-blue-400" />
            </div>

            <div className="min-w-0">

              <p className="text-xs text-blue-400 font-semibold uppercase tracking-wider mb-1">
                Selected Operation
              </p>

              <h2 className="text-lg font-semibold text-white">
                {activeTool.title}
              </h2>

              <p className="text-sm text-slate-400 mt-1">
                {activeTool.description}
              </p>

            </div>

          </div>

        </section>


        {/* UPLOAD SECTION */}

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`
            relative cursor-pointer rounded-2xl
            border-2 border-dashed p-8 sm:p-12
            text-center transition-all duration-200
            ${
              dragging
                ? "border-blue-400 bg-blue-500/10"
                : "border-slate-700 bg-[#111a2b] hover:border-blue-500/60 hover:bg-[#142038]"
            }
          `}
        >

          <input
            ref={fileInputRef}
            type="file"
            accept={activeTool.accept}
            multiple={activeTool.multiple}
            onChange={handleFileChange}
            onClick={(event) => event.stopPropagation()}
            className="hidden"
          />

          <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-500/10 flex items-center justify-center mb-5">
            <Upload className="w-8 h-8 text-blue-400" />
          </div>

          <h2 className="text-lg sm:text-xl font-semibold mb-2">
            {activeTool.fileType === "image"
              ? "Upload Your Images"
              : "Upload Your PDF Files"}
          </h2>

          <p className="text-sm text-slate-400 mb-5">
            Drag and drop your files here or click to browse.
          </p>

          <span className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors">
            <FilePlus2 className="w-4 h-4" />
            Select Files
          </span>

          <p className="text-xs text-slate-500 mt-5">
            {activeTool.fileType === "image"
              ? "JPG · JPEG · PNG · WebP · AVIF"
              : "PDF Documents"}
          </p>

          {!activeTool.multiple && (
            <p className="text-xs text-amber-400/80 mt-2">
              This operation accepts one PDF at a time.
            </p>
          )}

        </div>


        {/* ERROR MESSAGE */}

        {error && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4">

            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />

            <p className="text-sm text-red-300 break-words flex-1">
              {error}
            </p>

            <button
              type="button"
              onClick={() => setError("")}
              className="text-red-400 hover:text-white"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>

          </div>
        )}


        {/* INPUT PREVIEW WORKSPACE */}

        {files.length > 0 && (
          <InputPreview
            files={files}
            fileType={activeTool.fileType}
            onRemove={removeFile}
            onAddMore={() => fileInputRef.current?.click()}
            onClear={clearFiles}
          />
        )}


        {/* TOOL-SPECIFIC SETTINGS */}

        {selectedTool === "images-to-pdf" && files.length > 0 && (
          <ImagePdfSettings
            options={options}
            updateOption={updateOption}
          />
        )}


        {/* SELECTED CONVERSION COMPONENT */}

        {files.length > 0 && (
          <div className="mt-8">

            {ActiveComponent ? (
              <ActiveComponent
                files={files.map((item) => item.file)}
                options={options}
                onComplete={handleComplete}
                onError={handleError}
                    LoadingComponent={PdfLoading}

              />
            ) : (
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">

                <div className="flex items-start gap-3">

                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-1" />

                  <div>

                    <h3 className="font-semibold text-amber-300">
                      Conversion Component Not Connected
                    </h3>

                    <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                      The upload and preview workspace is ready. The
                      conversion component for {activeTool.title} still
                      needs to be connected.
                    </p>

                  </div>

                </div>

              </div>
            )}

          </div>
        )}


        {/* SUCCESS / DOWNLOAD SECTION */}

        {success && output && (
          <section className="mt-8 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 sm:p-6">

            <div className="flex items-start gap-3 mb-5">

              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              </div>

              <div className="min-w-0">

                <h2 className="font-semibold text-emerald-400">
                  Operation Completed Successfully
                </h2>

                <p className="text-sm text-slate-400 mt-1">
                  Your document is ready for download.
                </p>

              </div>

            </div>


            <div className="rounded-xl bg-[#0b1322] border border-slate-800 p-4 mb-5">

              <div className="flex items-center gap-3">

                <FileText className="w-8 h-8 text-blue-400 shrink-0" />

                <div className="min-w-0 flex-1">

                  <p className="text-sm font-medium truncate">
                    {output.filename}
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    {output.pages != null && `${output.pages} pages · `}
                    {formatBytes(output.size ?? output.blob?.size ?? 0)}
                  </p>

                </div>

              </div>

            </div>


            <button
              type="button"
              onClick={downloadOutput}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3.5 transition-colors"
            >
              <Download className="w-5 h-5" />
              Download File
            </button>

          </section>
        )}


        {/* FOOTER */}

        
      </div>
    </div>
  );
}
