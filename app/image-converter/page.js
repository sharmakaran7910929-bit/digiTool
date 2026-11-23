
import Link from "next/link";
import {
  Image as ImageIcon,
  Images,
  FileImage,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Zap,
  RefreshCw,
  FileType,
  Layers,
  Repeat,
} from "lucide-react";

export const metadata = {
  title: "Image Converter Tools | DigitalTool",
  description:
    "Convert PNG, JPG, WebP and AVIF images online. Explore free image format conversion tools for different image formats.",
};

const iconMap = {
  image: ImageIcon,
  file: FileImage,
  layers: Layers,
  refresh: RefreshCw,
  repeat: Repeat,
};

const toolGroups = [
  {
    title: "PNG Image Conversion",
    description: "Convert PNG images into other popular image formats.",
    icon: "file",
    tools: [
      {
        name: "PNG to JPG",
        slug: "png-to-jpg",
        description: "Convert PNG images into JPG format.",
        icon: "image",
      },
      {
        name: "PNG to WebP",
        slug: "png-to-webp",
        description: "Convert PNG images into WebP format.",
        icon: "refresh",
      },
      {
        name: "PNG to AVIF",
        slug: "png-to-avif",
        description: "Convert PNG images into AVIF format.",
        icon: "repeat",
      },
    ],
  },
  {
    title: "JPG Image Conversion",
    description: "Convert JPG images into alternative image formats.",
    icon: "image",
    tools: [
      {
        name: "JPG to PNG",
        slug: "jpg-to-png",
        description: "Convert JPG images into PNG format.",
        icon: "file",
      },
      {
        name: "JPG to WebP",
        slug: "jpg-to-webp",
        description: "Convert JPG images into WebP format.",
        icon: "refresh",
      },
      {
        name: "JPG to AVIF",
        slug: "jpg-to-avif",
        description: "Convert JPG images into AVIF format.",
        icon: "repeat",
      },
    ],
  },
  {
    title: "WebP Image Conversion",
    description: "Convert WebP images into widely used image formats.",
    icon: "layers",
    tools: [
      {
        name: "WebP to JPG",
        slug: "webp-to-jpg",
        description: "Convert WebP images into JPG format.",
        icon: "image",
      },
      {
        name: "WebP to PNG",
        slug: "webp-to-png",
        description: "Convert WebP images into PNG format.",
        icon: "file",
      },
      {
        name: "WebP to AVIF",
        slug: "webp-to-avif",
        description: "Convert WebP images into AVIF format.",
        icon: "repeat",
      },
    ],
  },
  {
    title: "AVIF Image Conversion",
    description: "Convert AVIF images into other popular image formats.",
    icon: "repeat",
    tools: [
      {
        name: "AVIF to JPG",
        slug: "avif-to-jpg",
        description: "Convert AVIF images into JPG format.",
        icon: "image",
      },
      {
        name: "AVIF to PNG",
        slug: "avif-to-png",
        description: "Convert AVIF images into PNG format.",
        icon: "file",
      },
      {
        name: "AVIF to WebP",
        slug: "avif-to-webp",
        description: "Convert AVIF images into WebP format.",
        icon: "refresh",
      },
    ],
  },
];

function ToolCard({ tool }) {
  const Icon = iconMap[tool.icon] || ImageIcon;

  return (
    <Link
      href={`/image-converter/${tool.slug}`}
      className="group relative flex min-h-[116px] items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-blue-400/40 hover:bg-blue-500/[0.07] hover:shadow-xl hover:shadow-blue-950/30 sm:p-5"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300 transition-all group-hover:border-blue-400/40 group-hover:from-blue-500/30 group-hover:to-violet-500/30">
        <Icon size={21} strokeWidth={1.8} />
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="pr-4 text-sm font-bold leading-6 text-white transition-colors group-hover:text-blue-300">
          {tool.name}
        </h3>

        <p className="mt-1 text-xs leading-5 text-slate-400">
          {tool.description}
        </p>
      </div>

      <ArrowUpRight
        size={17}
        className="absolute right-4 top-4 text-slate-500 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-300"
      />
    </Link>
  );
}

export default function ImageConverterPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      <div className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 top-80 h-[420px] w-[420px] rounded-full bg-violet-600/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:px-8">

        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/10 px-4 py-2 text-xs font-semibold text-blue-300">
            <Sparkles size={15} />
            IMAGE CONVERSION COLLECTION
          </div>

          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            Image Format{" "}
            <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
              Converter
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
            Convert images between PNG, JPG, WebP and AVIF formats with
            dedicated online conversion tools. Choose your source and
            destination format and find the right converter.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/image-converter/png-to-jpg"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:-translate-y-0.5 hover:shadow-blue-900/40"
            >
              <RefreshCw size={18} />
              Explore Converters
              <ArrowRight size={17} />
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs font-medium text-slate-400">
            <span className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-400" />
              Easy to use
            </span>
            <span className="flex items-center gap-2">
              <Zap size={16} className="text-blue-400" />
              Multiple formats
            </span>
            <span className="flex items-center gap-2">
              <FileType size={16} className="text-violet-400" />
              12 conversion tools
            </span>
          </div>
        </section>

        <div className="mt-20 space-y-16">
          {toolGroups.map((group, index) => {
            const GroupIcon = iconMap[group.icon] || ImageIcon;

            return (
              <section key={group.title} id={`conversion-group-${index}`}>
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.tools.map((tool) => (
                    <ToolCard key={tool.slug} tool={tool} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <section className="mt-20 overflow-hidden rounded-3xl border border-blue-400/20 bg-gradient-to-br from-blue-600/15 via-slate-900 to-violet-600/15 p-8 text-center sm:p-12">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/15 text-blue-300">
            <Images size={27} />
          </div>

          <h2 className="mt-5 text-2xl font-bold text-white sm:text-3xl">
            Convert Images Between Formats
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-400">
            Choose from our collection of PNG, JPG, WebP and AVIF
            converters to prepare images in the format you need.
          </p>

          <Link
            href="/image-converter/png-to-jpg"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-blue-500"
          >
            Explore Image Converters
            <ArrowRight size={17} />
          </Link>
        </section>

      </div>
    </main>
  );
}
