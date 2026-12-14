
"use client";

import { useEffect, useMemo, useState } from "react";
import { PDFDocument } from "pdf-lib";

import {
  Scissors,
  FileText,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Info,
  FileOutput,
} from "lucide-react";


// ============================================================
// PAGE RANGE VALIDATION
// ============================================================

function parsePageSelection(value, totalPages) {
  const input = value.trim();

  if (!input) {
    return {
      pages: [],
      error: "Please enter the page numbers or ranges you want to extract.",
    };
  }

  const parts = input.split(",");
  const selectedPages = new Set();

  for (const part of parts) {
    const segment = part.trim();

    if (!segment) {
      return {
        pages: [],
        error: "Invalid selection. Check the commas and page ranges.",
      };
    }

    // Individual page number or page range.
    const match = segment.match(/^(\d+)(?:\s*-\s*(\d+))?$/);

    if (!match) {
      return {
        pages: [],
        error: `Invalid page selection: "${segment}". Use numbers or ranges such as 3-7.`,
      };
    }

    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;

    // Page numbers must start from 1.
    if (start < 1 || end < 1) {
      return {
        pages: [],
        error: "Page numbers must start from 1.",
      };
    }

    // Reject reversed ranges.
    if (start > end) {
      return {
        pages: [],
        error: `Invalid range "${segment}". The starting page cannot exceed the ending page.`,
      };
    }

    // Check actual PDF page count.
    if (start > totalPages || end > totalPages) {
      return {
        pages: [],
        error: `Your PDF contains ${totalPages} pages. The selected range "${segment}" exceeds the available pages.`,
      };
    }

    // Add pages without duplicates.
    for (let page = start; page <= end; page++) {
      selectedPages.add(page);
    }
  }

  // Preserve original PDF page order.
  const pages = Array.from(selectedPages).sort(
    (a, b) => a - b
  );

  if (!pages.length) {
    return {
      pages: [],
      error: "No valid pages selected.",
    };
  }

  return {
    pages,
    error: "",
  };
}


// ============================================================
// FILE NAME HELPER
// ============================================================

function getOutputFilename(filename) {
  const name = filename.replace(/\.pdf$/i, "");

  return `${name}-split.pdf`;
}


// ============================================================
// SPLIT PDF COMPONENT
// ============================================================

export default function SplitPdf({
  files = [],
  onComplete,
  onError,
  LoadingComponent,
}) {
  // ----------------------------------------------------------
  // PDF STATE
  // ----------------------------------------------------------

  const file = files[0];

  const [pdfDocument, setPdfDocument] = useState(null);
  const [totalPages, setTotalPages] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  const [loadError, setLoadError] = useState("");
  const [selection, setSelection] = useState("");
  const [processingError, setProcessingError] = useState("");

  // ----------------------------------------------------------
  // LOAD PDF DOCUMENT
  // ----------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const loadPdf = async () => {
      setIsLoading(true);
      setPdfDocument(null);
      setTotalPages(0);
      setLoadError("");
      setProcessingError("");
      setSelection("");

      if (!file) {
        setIsLoading(false);
        return;
      }

      try {
        const buffer = await file.arrayBuffer();

        if (cancelled) return;

        const document = await PDFDocument.load(
          buffer
        );

        if (cancelled) return;

        setPdfDocument(document);
        setTotalPages(document.getPageCount());

      } catch (error) {
        console.error("PDF loading error:", error);

        if (!cancelled) {
          setLoadError(
            "Unable to read this PDF. It may be damaged, password-protected, or unsupported."
          );
        }

      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
    };

  }, [file]);


  // ----------------------------------------------------------
  // VALIDATE PAGE SELECTION
  // ----------------------------------------------------------

  const parsedSelection = useMemo(() => {
    if (!totalPages) {
      return {
        pages: [],
        error: "",
      };
    }

    return parsePageSelection(
      selection,
      totalPages
    );

  }, [selection, totalPages]);


  const selectedPages = parsedSelection.pages;

  const isValidSelection =
    selectedPages.length > 0 &&
    !parsedSelection.error &&
    !!pdfDocument;


  // ----------------------------------------------------------
  // UPDATE SELECTION
  // ----------------------------------------------------------

  const handleSelectionChange = (value) => {
    setSelection(value);
    setProcessingError("");
  };


  // ----------------------------------------------------------
  // EXTRACT SELECTED PAGES
  // ----------------------------------------------------------

 const handleSplitPdf = async () => {
  if (!pdfDocument || !isValidSelection || isProcessing) {
    return;
  }

  setIsProcessing(true);
  setProcessingError("");

  try {
    // --------------------------------------------------------
    // CREATE NEW PDF DOCUMENT
    // --------------------------------------------------------

    const outputPdf = await PDFDocument.create();

    // Convert page numbers into zero-based indexes.
    const pageIndexes = selectedPages.map(
      (pageNumber) => pageNumber - 1
    );

    // --------------------------------------------------------
    // COPY SELECTED PAGES
    // --------------------------------------------------------

    const copiedPages = await outputPdf.copyPages(
      pdfDocument,
      pageIndexes
    );

    // Add pages in their original order.
    copiedPages.forEach((page) => {
      outputPdf.addPage(page);
    });

    // --------------------------------------------------------
    // GENERATE PDF
    // --------------------------------------------------------

    const pdfBytes = await outputPdf.save({
      useObjectStreams: false,
    });

    // --------------------------------------------------------
    // VERIFY GENERATED PDF
    // --------------------------------------------------------

    const verifiedPdf = await PDFDocument.load(pdfBytes);

    if (verifiedPdf.getPageCount() !== selectedPages.length) {
      throw new Error("Generated PDF verification failed.");
    }

    // --------------------------------------------------------
    // CREATE PDF BLOB
    // --------------------------------------------------------

    const pdfBuffer = pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength
    );

    const blob = new Blob([pdfBuffer], {
      type: "application/pdf",
    });

    // --------------------------------------------------------
    // RETURN RESULT TO PARENT COMPONENT
    // --------------------------------------------------------

    onComplete({
      blob,
      filename: getOutputFilename(file.name),
      size: blob.size,
      pages: verifiedPdf.getPageCount(),
    });

  } catch (error) {
    console.error("PDF splitting error:", error);

    const message =
      "Unable to generate a valid PDF. Please try another document.";

    setProcessingError(message);

    if (onError) {
      onError(message);
    }

  } finally {
    setIsProcessing(false);
  }
};


  // ==========================================================
  // LOADING STATE
  // ==========================================================

 // ==========================================================
// LOADING STATE
// ==========================================================

if (isLoading || isProcessing) {
  const isExtracting = isProcessing;

  return LoadingComponent ? (
    <LoadingComponent
      title={isExtracting ? "Extracting PDF Pages" : "Preparing Split PDF"}
      description={
        isExtracting
          ? "Copying your selected pages into a new PDF."
          : "Reading your document and detecting its pages."
      }
      step={
        isExtracting
          ? "Generating your PDF..."
          : "Loading PDF document..."
      }
    />
  ) : (
    <div className="mt-8 rounded-2xl border border-slate-800 bg-[#111a2b] p-8 text-center">
      <LoaderCircle className="w-8 h-8 mx-auto text-blue-400 animate-spin" />
      <p className="text-sm text-slate-300 mt-3">
        {isExtracting
          ? "Extracting selected pages..."
          : "Loading PDF document..."}
      </p>
    </div>
  );
}


  // ==========================================================
  // PDF LOADING ERROR
  // ==========================================================

  if (loadError) {
    return (
      <div className="mt-8 rounded-2xl border border-red-500/20 bg-red-500/5 p-6">

        <div className="flex items-start gap-3">

          <AlertCircle className="w-6 h-6 shrink-0 text-red-400" />

          <div>
            <h3 className="font-semibold text-red-300">
              Unable to Load PDF
            </h3>

            <p className="text-sm text-slate-400 mt-2">
              {loadError}
            </p>
          </div>

        </div>

      </div>
    );
  }


  // ==========================================================
  // MAIN USER INTERFACE
  // ==========================================================

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#111a2b] overflow-hidden">

      {/* ---------------------------------------------------- */}
      {/* HEADER */}
      {/* ---------------------------------------------------- */}

      <div className="p-5 sm:p-6 border-b border-slate-800">

        <div className="flex items-center gap-3">

          <div className="w-11 h-11 rounded-xl bg-blue-500/15 flex items-center justify-center">
            <Scissors className="w-5 h-5 text-blue-400" />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-white">
              Extract PDF Pages
            </h2>

            <p className="text-xs text-slate-400 mt-1">
              Select specific pages or page ranges.
            </p>
          </div>

        </div>

      </div>


      {/* ---------------------------------------------------- */}
      {/* DOCUMENT INFORMATION */}
      {/* ---------------------------------------------------- */}

      <div className="p-5 sm:p-6">

        <div className="rounded-xl border border-slate-800 bg-[#0b1322] p-4">

          <div className="flex items-center gap-3">

            <div className="w-10 h-10 shrink-0 rounded-lg bg-red-500/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-red-400" />
            </div>

            <div className="min-w-0 flex-1">

              <p className="text-sm font-medium text-white truncate">
                {file.name}
              </p>

              <p className="text-xs text-slate-500 mt-1">
                {totalPages} pages available
              </p>

            </div>

            <div className="text-right shrink-0">

              <span className="text-xs text-blue-400 font-medium">
                PDF
              </span>

            </div>

          </div>

        </div>


        {/* -------------------------------------------------- */}
        {/* PAGE SELECTION */}
        {/* -------------------------------------------------- */}

        <div className="mt-7">

          <label
            htmlFor="split-pdf-pages"
            className="block text-sm font-semibold text-white mb-2"
          >
            Pages to Extract
          </label>

          <p className="text-xs text-slate-400 mb-3">
            Enter individual page numbers, ranges, or combine
            both using commas.
          </p>

          <input
            id="split-pdf-pages"
            type="text"
            value={selection}
            onChange={(event) =>
              handleSelectionChange(event.target.value)
            }
            placeholder="Example: 1-3, 5, 7-10"
            disabled={isProcessing}
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-xl border border-slate-700 bg-[#0b1322] px-4 py-3.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors focus:border-blue-500 disabled:opacity-50"
          />


          {/* ------------------------------------------------ */}
          {/* INPUT EXAMPLES */}
          {/* ------------------------------------------------ */}

          <div className="mt-4">

            <p className="text-xs font-medium text-slate-400 mb-3">
              Example selections
            </p>

            <div className="flex flex-wrap gap-2">

              {["1-3", "2-5", "3-7", "1, 3, 5"].map(
                (example) => (

                  <button
                    key={example}
                    type="button"
                    disabled={isProcessing}
                    onClick={() =>
                      handleSelectionChange(example)
                    }
                    className="rounded-lg border border-slate-700 bg-[#0b1322] px-3 py-2 text-xs text-slate-300 hover:border-blue-500 hover:text-blue-400 transition-colors disabled:opacity-50"
                  >
                    {example}
                  </button>

                )
              )}

            </div>

          </div>


          {/* ------------------------------------------------ */}
          {/* SELECTION VALIDATION */}
          {/* ------------------------------------------------ */}

          {selection.trim() && parsedSelection.error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">

              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />

              <p className="text-xs text-red-300 leading-relaxed">
                {parsedSelection.error}
              </p>

            </div>
          )}


          {/* ------------------------------------------------ */}
          {/* SELECTED PAGE SUMMARY */}
          {/* ------------------------------------------------ */}

          {isValidSelection && (

            <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">

              <div className="flex items-center gap-2">

                <CheckCircle2 className="w-5 h-5 text-emerald-400" />

                <p className="text-sm font-semibold text-emerald-300">
                  {selectedPages.length}{" "}
                  {selectedPages.length === 1 ? "Page" : "Pages"} Selected
                </p>

              </div>

              <div className="flex flex-wrap gap-2 mt-4">

                {selectedPages.map((pageNumber) => (

                  <span
                    key={pageNumber}
                    className="min-w-9 h-9 px-2 rounded-lg bg-[#0b1322] border border-slate-700 flex items-center justify-center text-xs font-medium text-slate-200"
                  >
                    {pageNumber}
                  </span>

                ))}

              </div>

            </div>

          )}

        </div>


        {/* -------------------------------------------------- */}
        {/* INFORMATION */}
        {/* -------------------------------------------------- */}

        <div className="mt-6 flex items-start gap-3 rounded-xl bg-blue-500/5 border border-blue-500/15 p-4">

          <Info className="w-5 h-5 shrink-0 text-blue-400 mt-0.5" />

          <div>

            <p className="text-sm font-medium text-blue-300">
              How page extraction works
            </p>

            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Selected pages are copied into a new PDF.
              Your original document remains unchanged.
              All processing happens locally in your browser.
            </p>

          </div>

        </div>


        {/* -------------------------------------------------- */}
        {/* PROCESSING ERROR */}
        {/* -------------------------------------------------- */}

        {processingError && (

          <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-4">

            <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />

            <p className="text-sm text-red-300">
              {processingError}
            </p>

          </div>

        )}


        {/* -------------------------------------------------- */}
        {/* SPLIT BUTTON */}
        {/* -------------------------------------------------- */}

        <button
          type="button"
          onClick={handleSplitPdf}
          disabled={!isValidSelection || isProcessing}
          className="w-full mt-7 flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed px-5 py-4 text-sm font-semibold text-white transition-colors"
        >

          {isProcessing ? (
            <>
              <LoaderCircle className="w-5 h-5 animate-spin" />
              Extracting Pages...
            </>
          ) : (
            <>
              <FileOutput className="w-5 h-5" />
              Extract Selected Pages
            </>
          )}

        </button>

        <p className="text-center text-xs text-slate-500 mt-3">
          A new PDF containing only your selected pages will be generated.
        </p>

      </div>

    </section>
  );
}
