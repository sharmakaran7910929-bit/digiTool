
import Link from "next/link";
import PDFMain from "../../components/pdf/main";

export const metadata = {
  title: "Free Online PDF Tools | Convert, Merge, Split & Compress | DigiTool",
  description:
    "Explore online PDF tools to convert images to PDF, convert PDF to images, merge, split, reorder, rotate and compress PDF documents with DigiTool.",
};

const pdfToolGroups = [
  {
    title: "Image to PDF Converters",
    description: "Convert JPG, PNG and other images into PDF documents.",
    links: [
      ["Combine Photos to PDF", "combine-photos-to-pdf"],
      ["Convert Photos to PDF", "convert-photos-to-pdf"],
      ["Convert JPG to PDF", "convert-jpg-to-pdf"],
      ["JPG to PDF", "jpg-to-pdf"],
      ["JPG to PDF Converter Online", "jpg-to-pdf-converter-online"],
      ["Merge Images to PDF", "merge-images-to-pdf"],
      ["Multiple Images to PDF", "multiple-images-to-pdf"],
      ["Photo to PDF", "photo-to-pdf"],
      ["Picture to PDF Online", "picture-to-pdf-online"],
      ["PNG to PDF", "png-to-pdf"],
      ["PNG to PDF Converter Online", "png-to-pdf-converter-online"],
      ["Scanned Images to PDF", "scanned-images-to-pdf"],
    ],
  },
  {
    title: "PDF to Image Converters",
    description: "Convert PDF pages into JPG, PNG and image files.",
    links: [
      ["Convert PDF to JPG Online", "convert-pdf-to-jpg-online"],
      ["Convert PDF to Picture Online", "convert-pdf-to-picture-online"],
      ["Extract Images from PDF", "extract-images-from-pdf"],
      ["Extract Pictures from PDF", "extract-pictures-from-pdf"],
      ["PDF Pages to Images", "pdf-pages-to-images"],
      ["PDF to JPG", "pdf-to-jpg"],
      ["PDF to JPG Best Quality", "pdf-to-jpg-best-quality"],
      ["PDF to PNG", "pdf-to-png"],
    ],
  },
  {
    title: "Merge and Combine PDF",
    description: "Combine multiple PDF documents into one file.",
    links: [
      ["Combine PDF", "combine-pdf"],
      ["Join PDF Files", "join-pdf-files"],
      ["Merge PDF", "merge-pdf"],
      ["Merge PDF Online", "merge-pdf-online"],
      ["Merge PDF Without Software", "merge-pdf-without-software"],
      ["Merge and Rearrange PDF", "merge-and-rearrange-pdf"],
      ["Merge and Reorder PDF", "merge-and-reorder-pdf"],
      ["Split and Merge PDF", "split-and-merge-pdf"],
    ],
  },
  {
    title: "Split and Extract PDF Pages",
    description: "Separate PDF documents and extract individual pages.",
    links: [
      ["PDF Divider", "pdf-divider"],
      ["Extract a Page from PDF", "extract-a-page-from-pdf"],
      ["Extract Pages from PDF", "extract-pages-from-pdf"],
      ["Separate One Page from PDF", "separate-one-page-from-pdf"],
      ["Separate PDF Pages", "separate-pdf-pages"],
      ["Split PDF", "split-pdf"],
      ["Split PDF by Page Range", "split-pdf-by-page-range"],
      ["Split PDF Free", "split-pdf-free"],
      ["Split PDF into Individual Pages", "split-pdf-into-individual-pages"],
      ["Split PDF Online", "split-pdf-online"],
      ["Unmerge PDF Pages", "unmerge-pdf-pages"],
    ],
  },
  {
    title: "Organize and Rearrange PDF",
    description: "Reorder, move, delete and add pages to PDF documents.",
    links: [
      ["Add Pages to PDF", "add-pages-to-pdf"],
      ["Delete Pages from PDF", "delete-pages-from-pdf"],
      ["Move Pages in PDF", "move-pages-in-pdf"],
      ["Rearrange PDF Pages", "rearrange-pdf-pages"],
      ["Reorder PDF Pages", "reorder-pdf-pages"],
    ],
  },
  {
    title: "Rotate and Change PDF Orientation",
    description: "Change page orientation and rotate PDF documents.",
    links: [
      ["Change PDF Orientation", "change-pdf-orientation"],
      ["Flip PDF", "flip-pdf"],
      ["Landscape PDF to Portrait", "landscape-pdf-to-portrait"],
      ["Portrait PDF to Landscape", "portrait-pdf-to-landscape"],
      ["Rotate PDF", "rotate-pdf"],
      ["Rotate PDF Free", "rotate-pdf-free"],
      ["Rotate PDF Online", "rotate-pdf-online"],
      ["Rotate PDF Pages", "rotate-pdf-pages"],
    ],
  },
  {
    title: "Compress and Reduce PDF Size",
    description: "Reduce PDF file size for easier sharing and storage.",
    links: [
      ["Compress PDF", "compress-pdf"],
      ["Compress PDF to 100KB", "compress-pdf-to-100kb"],
      ["Compress PDF to 1MB", "compress-pdf-to-1mb"],
      ["Compress PDF to 200KB", "compress-pdf-to-200kb"],
      ["Reduce PDF File Size", "reduce-pdf-file-size"],
      ["Reduce PDF Size", "reduce-pdf-size"],
    ],
  },
];

export default function Page() {
  return (
    <>
      <PDFMain />

      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Explore All PDF Tools
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400 sm:text-base">
            Discover free online PDF tools for converting, merging, splitting,
            organizing, rotating and compressing PDF documents.
          </p>
        </div>

        <div className="space-y-10">
          {pdfToolGroups.map((group) => (
            <div key={group.title}>
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {group.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {group.description}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.links.map(([label, slug]) => (
                  <Link
                    key={slug}
                    href={`/pdf-converter/${slug}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-500/50 dark:hover:bg-blue-500/10 dark:hover:text-blue-400"
                  >
                    <span>{label}</span>
                    <span className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-500">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
