
import Link from "next/link";
import {
  Image,
  Images,
  FileImage,
  FileText,
  FilePlus,
  FileMinus,
  FileOutput,
  Files,
  Layers,
  Scissors,
  RotateCw,
  Move,
  ListOrdered,
  Minimize2,
  Target,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  Zap,
  Gauge,
  Trash2,
  Combine,
} from "lucide-react";

export const metadata = {
  title: "Free Online PDF Tools | Convert, Merge, Split & Compress | DigiTool",
  description:
    "Explore online PDF tools to convert images to PDF, convert PDF to images, merge, split, reorder, rotate and compress PDF documents with DigiTool.",
};

const iconMap = {
  image: Image,
  images: Images,
  file: FileImage,
  text: FileText,
  plus: FilePlus,
  minus: FileMinus,
  output: FileOutput,
  files: Files,
  layers: Layers,
  scissors: Scissors,
  rotate: RotateCw,
  move: Move,
  order: ListOrdered,
  minimize: Minimize2,
  target: Target,
  trash: Trash2,
  combine: Combine,
  gauge: Gauge,
};

const toolGroups = [
  {
    title: "Image To PDF Tools",
    description:
      "Convert JPG, PNG, photographs and scanned images into PDF documents.",
    icon: "image",
    tools: [
      ["JPG To PDF", "jpg-to-pdf", "Convert JPG images into PDF documents.", "image"],
      ["PNG To PDF", "png-to-pdf", "Turn PNG images into PDF files.", "file"],
      ["Photo To PDF", "photo-to-pdf", "Convert digital photographs into PDF documents.", "images"],
      ["Multiple Images To PDF", "multiple-images-to-pdf", "Combine multiple images into one PDF.", "layers"],
      ["Picture To PDF Online", "picture-to-pdf-online", "Convert pictures into a PDF online.", "image"],
      ["JPG To PDF Converter Online", "jpg-to-pdf-converter-online", "Create PDF files from JPG images.", "file"],
      ["PNG To PDF Converter Online", "png-to-pdf-converter-online", "Convert PNG files into PDF format.", "file"],
      ["Scanned Images To PDF", "scanned-images-to-pdf", "Create PDF documents from scanned images.", "text"],
      ["Convert JPG To PDF", "convert-jpg-to-pdf", "Create a PDF document from JPG files.", "image"],
      ["Convert Photos To PDF", "convert-photos-to-pdf", "Turn your photos into a PDF file.", "images"],
    ],
  },
  {
    title: "PDF To Image Tools",
    description:
      "Convert PDF documents and individual PDF pages into image formats.",
    icon: "images",
    tools: [
      ["Convert PDF To JPG Online", "convert-pdf-to-jpg-online", "Convert PDF pages into JPG images.", "image"],
      ["Extract Images From PDF", "extract-images-from-pdf", "Extract embedded images from PDF documents.", "output"],
      ["Extract Pictures From PDF", "extract-pictures-from-pdf", "Get pictures contained inside PDF files.", "images"],
      ["Convert PDF To Picture Online", "convert-pdf-to-picture-online", "Turn PDF pages into picture files.", "file"],
      ["PDF To JPG Best Quality", "pdf-to-jpg-best-quality", "Convert PDF pages to high-quality JPG images.", "gauge"],
      ["PDF To JPG", "pdf-to-jpg", "Save PDF pages as JPG images.", "image"],
      ["PDF To PNG", "pdf-to-png", "Convert PDF pages into PNG images.", "file"],
      ["PDF Pages To Images", "pdf-pages-to-images", "Export PDF pages as separate images.", "layers"],
    ],
  },
  {
    title: "Merge PDF Tools",
    description:
      "Join PDF documents, combine images and add pages to existing files.",
    icon: "combine",
    tools: [
      ["Merge PDF Online", "merge-pdf-online", "Combine multiple PDF documents into one file.", "combine"],
      ["Combine PDF", "combine-pdf", "Join PDF files into a single document.", "files"],
      ["Merge Images To PDF", "merge-images-to-pdf", "Combine images and create one PDF document.", "images"],
      ["Combine Photos To PDF", "combine-photos-to-pdf", "Put multiple photos together in a PDF.", "image"],
      ["Merge PDF Without Software", "merge-pdf-without-software", "Combine PDF files directly in your browser.", "files"],
      ["Merge And Reorder PDF", "merge-and-reorder-pdf", "Combine documents and arrange their page order.", "order"],
      ["Merge PDF", "merge-pdf", "Join multiple PDF files into one document.", "combine"],
      ["Join PDF Files", "join-pdf-files", "Join separate PDF documents together.", "files"],
      ["Add Pages To PDF", "add-pages-to-pdf", "Add pages from another document to a PDF.", "plus"],
    ],
  },
  {
    title: "Split PDF Tools",
    description:
      "Separate PDF pages, extract selected pages and divide large documents.",
    icon: "scissors",
    tools: [
      ["Split PDF Online", "split-pdf-online", "Split a PDF document into smaller files.", "scissors"],
      ["Extract Pages From PDF", "extract-pages-from-pdf", "Extract selected pages from a PDF.", "output"],
      ["Separate PDF Pages", "separate-pdf-pages", "Separate PDF pages into individual documents.", "layers"],
      ["Split PDF By Page Range", "split-pdf-by-page-range", "Split a PDF using a selected page range.", "scissors"],
      ["Split PDF Free", "split-pdf-free", "Separate PDF documents using an online tool.", "file"],
      ["PDF Divider", "pdf-divider", "Divide a PDF document into separate parts.", "minus"],
      ["Split And Merge PDF", "split-and-merge-pdf", "Separate PDF pages and combine selected documents.", "combine"],
      ["Separate One Page From PDF", "separate-one-page-from-pdf", "Extract one selected page from a PDF.", "output"],
      ["Unmerge PDF Pages", "unmerge-pdf-pages", "Separate a combined PDF into individual parts.", "files"],
      ["Delete Pages From PDF", "delete-pages-from-pdf", "Remove unwanted pages from a PDF.", "trash"],
      ["Split PDF", "split-pdf", "Divide a PDF into multiple documents.", "scissors"],
      ["Extract A Page From PDF", "extract-a-page-from-pdf", "Take a particular page out of a PDF file.", "output"],
      ["Split PDF Into Individual Pages", "split-pdf-into-individual-pages", "Create separate PDF files for individual pages.", "layers"],
    ],
  },
  {
    title: "Reorder PDF Tools",
    description:
      "Change the sequence of pages and arrange PDF documents in the desired order.",
    icon: "order",
    tools: [
      ["Rearrange PDF Pages", "rearrange-pdf-pages", "Change the order of pages in a PDF.", "move"],
      ["Reorder PDF Pages", "reorder-pdf-pages", "Arrange PDF pages in a new sequence.", "order"],
      ["Merge And Rearrange PDF", "merge-and-rearrange-pdf", "Combine PDF files and rearrange their pages.", "combine"],
      ["Move Pages In PDF", "move-pages-in-pdf", "Move selected pages to a different position.", "move"],
    ],
  },
  {
    title: "Rotate PDF Tools",
    description:
      "Rotate PDF pages and change document orientation.",
    icon: "rotate",
    tools: [
      ["Rotate PDF Online", "rotate-pdf-online", "Rotate PDF pages directly in your browser.", "rotate"],
      ["Rotate PDF Free", "rotate-pdf-free", "Rotate PDF documents using an online tool.", "rotate"],
      ["Change PDF Orientation", "change-pdf-orientation", "Change the orientation of PDF pages.", "order"],
      ["Landscape PDF To Portrait", "landscape-pdf-to-portrait", "Change landscape PDF pages to portrait.", "file"],
      ["Portrait PDF To Landscape", "portrait-pdf-to-landscape", "Change portrait PDF pages to landscape.", "file"],
      ["Flip PDF", "flip-pdf", "Flip PDF page content when supported.", "rotate"],
      ["Rotate PDF", "rotate-pdf", "Change the rotation of PDF pages.", "rotate"],
      ["Rotate PDF Pages", "rotate-pdf-pages", "Rotate selected pages in a PDF document.", "order"],
    ],
  },
  {
    title: "Compress PDF Tools",
    description:
      "Reduce PDF file sizes and explore common target-size compression options.",
    icon: "minimize",
    tools: [
      ["Reduce PDF File Size", "reduce-pdf-file-size", "Reduce the size of large PDF documents.", "minimize"],
      ["Compress PDF", "compress-pdf", "Compress PDF documents to reduce file size.", "gauge"],
      ["Reduce PDF Size", "reduce-pdf-size", "Make PDF documents smaller and easier to share.", "minimize"],
      ["Compress PDF To 200KB", "compress-pdf-to-200kb", "Try to reduce a PDF to a 200KB target.", "target"],
      ["Compress PDF To 100KB", "compress-pdf-to-100kb", "Try to reduce a PDF to a 100KB target.", "target"],
      ["Compress PDF To 1MB", "compress-pdf-to-1mb", "Try to reduce a PDF to a 1MB target.", "target"],
    ],
  },
];

function ToolCard({ tool }) {
  const [name, slug, description, icon] = tool;
  const Icon = iconMap[icon] || FileText;

  return (
    <Link
      href={`/pdf-converter/${slug}`}
      className="group relative flex min-h-[116px] items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-blue-400/40 hover:bg-blue-500/[0.07] hover:shadow-xl hover:shadow-blue-950/30 sm:p-5"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300 transition-all group-hover:border-blue-400/40 group-hover:from-blue-500/30 group-hover:to-violet-500/30">
        <Icon size={21} strokeWidth={1.8} />
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="pr-4 text-sm font-bold leading-6 text-white transition-colors group-hover:text-blue-300">
          {name}
        </h3>
        <p className="mt-1 text-xs leading-5 text-slate-400">
          {description}
        </p>
      </div>

      <ArrowUpRight
        size={17}
        className="absolute right-4 top-4 text-slate-500 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-300"
      />
    </Link>
  );
}

export default function PDFConverterPage() {
  const totalTools = toolGroups.reduce(
    (total, group) => total + group.tools.length,
    0
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* Background Decoration */}
      <div className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 top-80 h-[420px] w-[420px] rounded-full bg-violet-600/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:px-8">

        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/10 px-4 py-2 text-xs font-semibold text-blue-300">
            <Sparkles size={15} />
            PDF TOOLS COLLECTION
          </div>

          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            PDF Converter{" "}
            <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
              Tools
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
            Convert images to PDF, extract images from PDF files, merge
            documents, split pages, rearrange, rotate and reduce PDF file
            sizes with our collection of online PDF tools.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#pdf-tools"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:-translate-y-0.5"
            >
              <FileText size={18} />
              Explore PDF Tools
              <ArrowRight size={17} />
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs font-medium text-slate-400">
            <span className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-400" />
              Simple workflows
            </span>
            <span className="flex items-center gap-2">
              <Zap size={16} className="text-blue-400" />
              Multiple PDF tools
            </span>
            <span className="flex items-center gap-2">
              <Files size={16} className="text-violet-400" />
              Document operations
            </span>
          </div>

          <p className="mt-5 text-xs text-slate-500">
            {totalTools} PDF Tool Pages Across {toolGroups.length} Categories
          </p>
        </section>

        {/* All PDF Tool Groups */}
        <div id="pdf-tools" className="mt-20 space-y-16">
          {toolGroups.map((group, index) => {
            const GroupIcon = iconMap[group.icon] || FileText;

            return (
              <section key={group.title} id={`pdf-tool-group-${index}`}>
                <div className="mb-7 flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
                    <GroupIcon size={21} />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-white sm:text-2xl">
                      {group.title}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-slate-400">
                      {group.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.tools.map((tool) => (
                    <ToolCard key={tool[1]} tool={tool} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <section className="mt-20 overflow-hidden rounded-3xl border border-blue-400/20 bg-gradient-to-br from-blue-600/15 via-slate-900 to-violet-600/15 p-8 text-center sm:p-12">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/15 text-blue-300">
            <FilePlus size={27} />
          </div>

          <h2 className="mt-5 text-2xl font-bold text-white sm:text-3xl">
            What Do You Want To Do With Your PDF?
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-400">
            Choose the right tool for your document. Convert, organize,
            extract, rotate or compress PDF files using the available tools.
          </p>

          <a
            href="#pdf-tools"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-blue-500"
          >
            Browse All PDF Tools
            <ArrowRight size={17} />
          </a>
        </section>
      </div>
    </main>
  );
}
