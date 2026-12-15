
"use client";

import { LoaderCircle, FileText, Sparkles } from "lucide-react";

export default function PdfLoading({
  title = "Processing your PDF",
  description = "Please wait while we process your file.",
  progress = null,
  step = null,
  className = "",
}) {
  const hasProgress =
    typeof progress === "number" && Number.isFinite(progress);

  const percentage = hasProgress
    ? Math.min(100, Math.max(0, Math.round(progress)))
    : null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-blue-950/75 p-4 backdrop-blur-sm ${className}`}
    >
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-lg rounded-2xl border border-blue-400/20 bg-[#111a2b] p-6 shadow-2xl shadow-blue-950/50 sm:p-8"
      >
        <div className="mx-auto flex max-w-md flex-col items-center text-center">

          {/* Loading Icon */}
          <div className="relative mb-5 flex h-20 w-20 items-center justify-center">

            <div className="absolute inset-0 rounded-full border-2 border-blue-500/10" />

            <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-blue-500 border-r-blue-400" />

            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10">
              <FileText className="h-7 w-7 text-blue-400" />
            </div>

            <div className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-[#17243a]">
              <Sparkles className="h-3.5 w-3.5 text-blue-400" />
            </div>

          </div>

          {/* Loading Title */}
          <h3 className="text-lg font-bold text-white sm:text-xl">
            {title}
          </h3>

          {/* Description */}
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
            {description}
          </p>

          {/* Optional Processing Step */}
          {step && (
            <p className="mt-3 text-xs font-medium text-blue-400">
              {step}
            </p>
          )}

          {/* Progress */}
          <div className="mt-7 w-full">

            <div className="mb-2 flex items-center justify-between text-xs">

              <span className="font-medium text-slate-400">
                {hasProgress ? "Processing progress" : "Working..."}
              </span>

              {hasProgress && (
                <span className="font-semibold tabular-nums text-blue-400">
                  {percentage}%
                </span>
              )}

            </div>

            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
              role="progressbar"
              aria-label="PDF processing progress"
              aria-valuemin={0}
              aria-valuemax={100}
              {...(hasProgress
                ? { "aria-valuenow": percentage }
                : {})}
            >
              {hasProgress ? (
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-300 ease-out"
                  style={{ width: `${percentage}%` }}
                />
              ) : (
                <div className="h-full w-1/3 animate-[loading_1.5s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" />
              )}
            </div>

          </div>

          {/* Processing Note */}
          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            <span>Please keep this tab open.</span>
          </div>

        </div>
      </div>

      <style jsx>{`
        @keyframes loading {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(300%);
          }
        }
      `}</style>
    </div>
  );
}
