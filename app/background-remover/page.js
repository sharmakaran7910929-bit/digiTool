
import Link from "next/link";
import {
  Image,
  ImagePlus,
  Eraser,
  ScanSearch,
  FileSignature,
  Type,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Layers,
  WandSparkles,
} from "lucide-react";
import BackgroundRemoverInterfaceMain from "../../components/background-remover/main";

export const metadata = {
  title: "Background & Image Editing Tools | DigiTool",
  description:
    "Explore free online image editing tools to change backgrounds, remove objects, create transparent backgrounds, and remove text, signatures, and logos.",
};

const tools = [
  {
    title: "Background Changer",
    description:
      "Replace your image background with a solid colour or another image while keeping your selected subject.",
    href: "/background-remover/background-changer",
    icon: ImagePlus,
    color: "blue",
    tag: "Background Editing",
  },
  {
    title: "Transparent Background Maker",
    description:
      "Make selected areas transparent and export your image as a PNG with an alpha channel.",
    href: "/background-remover/transparent-background-maker",
    icon: Layers,
    color: "purple",
    tag: "Transparency",
  },
  {
    title: "White Background Maker",
    description:
      "Create a clean white background for product photos, documents, portraits, and other images.",
    href: "/background-remover/white-background-maker",
    icon: Image,
    color: "cyan",
    tag: "Background Editing",
  },
  {
    title: "Object Remover",
    description:
      "Select unwanted objects and replace the selected area with a solid colour or content from another image.",
    href: "/background-remover/object-remover",
    icon: Eraser,
    color: "rose",
    tag: "Object Editing",
  },
  {
    title: "Text Remover",
    description:
      "Select unwanted text areas in an image and remove or replace them using the available editing tools.",
    href: "/background-remover/text-remover",
    icon: Type,
    color: "amber",
    tag: "Text Editing",
  },
  {
    title: "Signature Background Remover",
    description:
      "Work with signature images and select unwanted background areas for cleaner results.",
    href: "/background-remover/signature-background-remover",
    icon: FileSignature,
    color: "emerald",
    tag: "Signature Editing",
  },
  {
    title: "Logo Background Remover",
    description:
      "Remove unwanted background areas around logos using manual image selection tools.",
    href: "/background-remover/logo-background-remover",
    icon: ScanSearch,
    color: "indigo",
    tag: "Logo Editing",
  },
];

const colorStyles = {
  blue: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  purple: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  cyan: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  rose: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  amber: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  indigo: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
};

export default function BackgroundRemoverPage() {
  return (
    <main className="min-h-screen bg-[#080d18] text-slate-100">

     <BackgroundRemoverInterfaceMain />;

      <section
        id="image-tools"
        className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20"
      >
        <div className="mb-10 max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-400">
            Explore the collection
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Choose an Image Editing Tool
          </h2>

          <p className="mt-4 text-sm leading-7 text-slate-400 sm:text-base">
            Select the tool that matches your editing task.
            Each tool provides a dedicated workspace for its
            particular image operation.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

          {tools.map((tool) => {
            const Icon = tool.icon;

            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex h-full flex-col rounded-2xl border border-slate-800 bg-[#101827] p-6 shadow-lg shadow-black/10 transition duration-300 hover:-translate-y-1 hover:border-blue-500/50 hover:bg-[#131e30] hover:shadow-xl hover:shadow-blue-950/20"
              >
                <div className="flex items-start justify-between gap-3">

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border ${colorStyles[tool.color]}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>

                  <span className="rounded-full border border-slate-700 bg-slate-800/70 px-3 py-1 text-[10px] font-medium text-slate-400">
                    {tool.tag}
                  </span>

                </div>

                <h3 className="mt-6 text-lg font-bold text-slate-100 transition group-hover:text-blue-400">
                  {tool.title}
                </h3>

                <p className="mt-3 flex-1 text-sm leading-7 text-slate-400">
                  {tool.description}
                </p>

                <div className="mt-6 flex items-center justify-between border-t border-slate-700/70 pt-4">
                  <span className="text-xs font-semibold text-blue-400">
                    Open Tool
                  </span>

                  <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-1 group-hover:text-blue-400" />
                </div>

              </Link>
            );
          })}

        </div>
      </section>

      {/* INFORMATION SECTION */}

      <section className="border-t border-slate-800 bg-[#0b1220]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-14 sm:px-8 md:grid-cols-3">

          <div>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
              <Layers className="h-5 w-5" />
            </div>

            <h3 className="font-bold text-slate-200">
              Multiple Editing Options
            </h3>

            <p className="mt-2 text-sm leading-7 text-slate-400">
              Work with different image operations from one
              organized collection of tools.
            </p>
          </div>

          <div>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>

            <h3 className="font-bold text-slate-200">
              Browser-Based Processing
            </h3>

            <p className="mt-2 text-sm leading-7 text-slate-400">
              Designed for convenient image editing directly
              through your web browser.
            </p>
          </div>

          <div>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-purple-500/20 bg-purple-500/10 text-purple-400">
              <WandSparkles className="h-5 w-5" />
            </div>

            <h3 className="font-bold text-slate-200">
              Practical Results
            </h3>

            <p className="mt-2 text-sm leading-7 text-slate-400">
              Choose focused tools for background changes,
              object replacement, and other image editing tasks.
            </p>
          </div>

        </div>
      </section>

    </main>
  );
}
