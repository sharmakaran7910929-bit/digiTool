
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Image as ImageIcon,
  ArrowRight,
  Zap,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  LockKeyhole,
  FileText,
  Command,
  ScanSearch,
  Heart,
  WandSparkles,
  Layers,
  Eraser,
  FileImage,
  RefreshCw,
  Scissors,
  MoveHorizontal,
  MousePointer2,
  Stars,
  ArrowUpRight,
  CircleCheck,
  Boxes,
  Palette,
} from "lucide-react";

const tools = [
  {
    name: "Image Tools",
    description:
      "Compress, resize, and convert JPG, PNG, WebP, AVIF, and other supported image formats with practical image processing tools.",
    category: "Images",
    icon: ImageIcon,
    href: "/image-compressor",
    tag: "Image Processing",
    color: "blue",
    features: ["Compress Images", "Resize Images", "Convert Formats"],
  },
  {
    name: "PDF Tools",
    description:
      "Merge PDF files, split pages, reorder and rotate documents, convert images to PDF, and convert PDF pages into images.",
    category: "PDF",
    icon: FileText,
    href: "/pdf-converter",
    tag: "PDF Management",
    color: "purple",
    features: ["Merge PDF", "Split PDF", "Convert PDF"],
  },
  {
    name: "Background & Image Editing",
    description:
      "Change image backgrounds, remove unwanted objects, erase text and signatures, and create transparent or white backgrounds.",
    category: "Background Editing",
    icon: WandSparkles,
    href: "/background-remover",
    tag: "Image Editing Studio",
    color: "cyan",
    features: ["Background Changer", "Object Remover", "Transparent PNG"],
  },
];

const categories = [
  "All Tools",
  "Images",
  "PDF",
  "Background Editing",
];

const benefits = [
  {
    icon: Zap,
    title: "Fast Processing",
    description:
      "Complete everyday image and PDF tasks with practical tools designed to save time.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy Focused",
    description:
      "We aim to keep file processing straightforward and privacy-conscious across our tools.",
  },
  {
    icon: LockKeyhole,
    title: "No Account Needed",
    description:
      "Access available tools without creating an account or going through unnecessary registration.",
  },
  {
    icon: Heart,
    title: "Easy to Use",
    description:
      "Simple interfaces bring useful file operations together without unnecessary complexity.",
  },
];

const colorStyles = {
  blue: {
    icon: "bg-blue-500/15 text-blue-400",
    border: "hover:border-blue-400/40",
    tag: "bg-blue-500/10 text-blue-300",
    button: "bg-blue-600 hover:bg-blue-500",
    glow: "bg-blue-500/10",
  },
  purple: {
    icon: "bg-purple-500/15 text-purple-400",
    border: "hover:border-purple-400/40",
    tag: "bg-purple-500/10 text-purple-300",
    button: "bg-purple-600 hover:bg-purple-500",
    glow: "bg-purple-500/10",
  },
  cyan: {
    icon: "bg-cyan-500/15 text-cyan-400",
    border: "hover:border-cyan-400/40",
    tag: "bg-cyan-500/10 text-cyan-300",
    button: "bg-cyan-600 hover:bg-cyan-500",
    glow: "bg-cyan-500/10",
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

export default function Home() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Tools");

  const filteredTools = useMemo(() => {
    const searchTerm = search.toLowerCase().trim();

    return tools.filter((tool) => {
      const matchesCategory =
        category === "All Tools" || tool.category === category;

      const searchableText = [
        tool.name,
        tool.description,
        tool.category,
        tool.tag,
        ...tool.features,
      ]
        .join(" ")
        .toLowerCase();

      return (
        matchesCategory &&
        searchableText.includes(searchTerm)
      );
    });
  }, [search, category]);

  const scrollToTools = () => {
    document.getElementById("tools")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#070b16] text-white selection:bg-blue-500/30">

      {/* BACKGROUND EFFECTS */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <motion.div
          animate={{
            x: [0, 45, 0],
            y: [0, 35, 0],
          }}
          transition={{
            duration: 16,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -left-52 -top-48 h-[600px] w-[600px] rounded-full bg-blue-600/10 blur-[140px]"
        />

        <motion.div
          animate={{
            x: [0, -40, 0],
            y: [0, 50, 0],
          }}
          transition={{
            duration: 19,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -right-52 top-[500px] h-[600px] w-[600px] rounded-full bg-purple-600/10 blur-[140px]"
        />

        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(148,163,184,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.5) 1px, transparent 1px)",
            backgroundSize: "55px 55px",
          }}
        />
      </div>

      {/* HERO */}
      <section className="relative z-10 px-5 pb-16 pt-20 md:pb-24 md:pt-28">
        <div className="mx-auto max-w-6xl text-center">

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/[0.08] px-4 py-2 text-xs font-semibold text-blue-300"
          >
            <Sparkles size={14} />
            SMART TOOLS. SIMPLIFIED.
            <span className="rounded-full bg-blue-500/20 px-2 py-1 text-[9px] tracking-wider">
              DIGITOOL
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.7 }}
            className="text-4xl font-bold leading-[1.15] tracking-tight sm:text-6xl lg:text-7xl"
          >
            Get more done.
            <br />
            <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-purple-400 bg-clip-text text-transparent">
              The simpler way.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mx-auto mt-7 max-w-2xl text-base leading-8 text-slate-400 md:text-lg"
          >
            Everything you need for everyday digital tasks.
            Edit images, manage PDF documents, change backgrounds,
            and simplify your work with practical online tools.
          </motion.p>

          {/* SEARCH */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mx-auto mt-10 max-w-2xl"
          >
            <div className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-[#111a2d]/90 p-2 shadow-2xl shadow-black/30 transition duration-300 focus-within:border-blue-400/60 focus-within:shadow-blue-500/10">
              <Search
                className="ml-3 shrink-0 text-slate-400"
                size={21}
              />

              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (e.target.value) scrollToTools();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") scrollToTools();
                }}
                placeholder="What do you want to do today?"
                className="h-12 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500 md:text-base"
              />

              <button
                onClick={scrollToTools}
                className="hidden items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold transition hover:bg-blue-500 sm:flex"
              >
                Find Tools <ArrowRight size={16} />
              </button>

              <button
                onClick={scrollToTools}
                className="rounded-xl bg-blue-600 p-3 transition hover:bg-blue-500 sm:hidden"
                aria-label="Search tools"
              >
                <ArrowRight size={18} />
              </button>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              Try: compress image, merge PDF, remove object,
              change background, transparent PNG
            </p>
          </motion.div>

          {/* QUICK BENEFITS */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-4 text-xs font-medium text-slate-400"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-emerald-400" />
              No registration
            </span>

            <span className="flex items-center gap-2">
              <Zap size={15} className="text-yellow-400" />
              Simple workflows
            </span>

            <span className="flex items-center gap-2">
              <ShieldCheck size={15} className="text-blue-400" />
              Privacy focused
            </span>
          </motion.div>
        </div>

        {/* WORKSPACE PREVIEW */}
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          className="relative mx-auto mt-20 max-w-5xl"
        >
          <div className="absolute -inset-8 rounded-[40px] bg-gradient-to-r from-blue-600/15 via-cyan-500/10 to-purple-600/15 blur-3xl" />

          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#101a2e]/95 p-5 shadow-2xl shadow-black/40 md:p-8">

            <div className="mb-7 flex items-center justify-between border-b border-white/[0.08] pb-5">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-green-400" />
              </div>

              <span className="text-xs font-medium tracking-wide text-slate-400">
                DIGITOOL WORKSPACE
              </span>

              <Sparkles size={17} className="text-blue-400" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

              <WorkspaceCard
                href="/image-compressor"
                icon={ImageIcon}
                title="Image Tools"
                description="Compress, resize and convert images."
                color="blue"
              />

              <WorkspaceCard
                href="/pdf-converter"
                icon={FileText}
                title="PDF Tools"
                description="Merge, split and organize PDF files."
                color="purple"
              />

              <WorkspaceCard
                href="/background-remover"
                icon={WandSparkles}
                title="Background Studio"
                description="Edit backgrounds and remove unwanted elements."
                color="cyan"
              />

            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 border-t border-white/[0.07] pt-6 text-xs text-slate-500">
              <span className="flex items-center gap-2">
                <Layers size={14} /> Multiple tool categories
              </span>
              <span className="hidden text-slate-700 sm:inline">•</span>
              <span className="flex items-center gap-2">
                <MousePointer2 size={14} /> Simple controls
              </span>
              <span className="hidden text-slate-700 sm:inline">•</span>
              <span className="flex items-center gap-2">
                <Stars size={14} /> Practical solutions
              </span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* TOOL LIBRARY */}
      <section
        id="tools"
        className="relative z-10 scroll-mt-20 px-5 py-24"
      >
        <div className="mx-auto max-w-7xl">

          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end"
          >
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wider text-blue-400">
                <Command size={17} />
                TOOL LIBRARY
              </div>

              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
                Explore Our Tools
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-400">
                Discover practical tools for image processing,
                PDF management and image editing.
                Everything organized in one place.
              </p>
            </div>

            <span className="w-fit rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-slate-400">
              {tools.length} tool categories
            </span>
          </motion.div>

          {/* CATEGORY FILTER */}
          <div className="mb-8 flex flex-wrap gap-3">
            {categories.map((item) => (
              <button
                key={item}
                onClick={() => setCategory(item)}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition duration-300 ${
                  category === item
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                    : "border border-white/10 bg-white/[0.03] text-slate-400 hover:border-blue-400/30 hover:text-white"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {/* TOOL CARDS */}
          <motion.div
            layout
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            <AnimatePresence mode="popLayout">
              {filteredTools.map((tool) => {
                const Icon = tool.icon;
                const style = colorStyles[tool.color];

                return (
                  <motion.div
                    key={tool.name}
                    layout
                    initial={{ opacity: 0, y: 20, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.3 }}
                    whileHover={{ y: -5 }}
                    className={`group relative flex min-h-[330px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101a2e]/80 p-6 transition duration-300 ${style.border}`}
                  >
                    <div className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full blur-3xl ${style.glow}`} />

                    <div className="relative mb-6 flex items-center justify-between">
                      <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${style.icon}`}>
                        <Icon size={28} />
                      </div>

                      <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1.5 text-[10px] font-bold text-emerald-400">
                        <CircleCheck size={12} />
                        AVAILABLE
                      </span>
                    </div>

                    <div className="relative flex-1">
                      <span className={`mb-3 inline-block rounded-md px-2.5 py-1 text-[10px] font-bold ${style.tag}`}>
                        {tool.tag}
                      </span>

                      <h3 className="text-xl font-bold leading-snug">
                        {tool.name}
                      </h3>

                      <p className="mt-3 text-sm leading-7 text-slate-400">
                        {tool.description}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-2">
                        {tool.features.map((feature) => (
                          <span
                            key={feature}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-[10px] text-slate-400"
                          >
                            {feature}
                          </span>
                        ))}
                      </div>
                    </div>

                    <Link
                      href={tool.href}
                      className={`relative mt-7 flex items-center justify-between rounded-xl px-4 py-3.5 text-sm font-bold text-white transition ${style.button}`}
                    >
                      Explore Tools
                      <ArrowUpRight size={18} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>

          {/* EMPTY RESULT */}
          {filteredTools.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] py-16 text-center">
              <ScanSearch
                className="mx-auto mb-4 text-slate-500"
                size={35}
              />

              <h3 className="text-lg font-bold">No tools found</h3>

              <p className="mt-2 text-sm text-slate-500">
                Try a different keyword or category.
              </p>

              <button
                onClick={() => {
                  setSearch("");
                  setCategory("All Tools");
                }}
                className="mt-5 text-sm font-bold text-blue-400 hover:text-blue-300"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* BACKGROUND EDITING HIGHLIGHT */}
      <section className="relative z-10 px-5 pb-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-cyan-400/15 bg-gradient-to-br from-[#102238] via-[#10172b] to-[#17152e] p-7 md:p-12">

          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-cyan-500/10 blur-[100px]" />

          <div className="relative grid items-center gap-10 lg:grid-cols-2">

            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-xs font-bold text-cyan-300">
                <WandSparkles size={14} />
                IMAGE EDITING STUDIO
              </span>

              <h2 className="mt-6 text-3xl font-bold leading-tight md:text-5xl">
                More control over
                <span className="block bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
                  your images.
                </span>
              </h2>

              <p className="mt-5 max-w-xl text-sm leading-7 text-slate-400 md:text-base">
                Make precise image edits with dedicated tools.
                Change backgrounds, remove objects, erase text
                and signatures, or create transparent images
                with manual selection controls.
              </p>

              <Link
                href="/background-remover"
                className="mt-8 inline-flex items-center gap-3 rounded-xl bg-cyan-600 px-6 py-4 text-sm font-bold text-white transition hover:-translate-y-1 hover:bg-cyan-500"
              >
                Explore Image Editing Studio
                <ArrowRight size={18} />
              </Link>
            </div>

            {/* FEATURE ICON GRID */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: ImageIcon, name: "Background Changer" },
                { icon: Eraser, name: "Object Remover" },
                { icon: ScanSearch, name: "Text Remover" },
                { icon: Palette, name: "White Background" },
                { icon: FileImage, name: "Transparent PNG" },
                { icon: RefreshCw, name: "Logo & Signature" },
              ].map((item, index) => {
                const Icon = item.icon;

                return (
                  <motion.div
                    key={item.name}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.08 }}
                    whileHover={{ y: -4 }}
                    className="rounded-2xl border border-white/[0.08] bg-white/[0.04] p-5 transition hover:border-cyan-400/30 hover:bg-white/[0.07]"
                  >
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                      <Icon size={23} />
                    </div>

                    <p className="text-xs font-semibold text-slate-300">
                      {item.name}
                    </p>
                  </motion.div>
                );
              })}
            </div>

          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section
        id="features"
        className="relative z-10 border-y border-white/[0.06] bg-white/[0.015] px-5 py-24"
      >
        <div className="mx-auto max-w-7xl">

          <div className="mx-auto mb-14 max-w-2xl text-center">
            <span className="text-sm font-bold tracking-wider text-blue-400">
              WHY DIGITOOL
            </span>

            <h2 className="mt-4 text-3xl font-bold md:text-4xl">
              Useful tools. No unnecessary complexity.
            </h2>

            <p className="mt-4 text-sm leading-7 text-slate-400">
              Everyday file management should be simple,
              accessible, and straightforward. DigiTool brings
              practical digital operations together.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((benefit, i) => {
              const Icon = benefit.icon;

              return (
                <motion.div
                  key={benefit.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  whileHover={{ y: -5 }}
                  className="rounded-2xl border border-white/[0.07] bg-[#101a30]/70 p-6 transition hover:border-blue-400/30"
                >
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                    <Icon size={24} />
                  </div>

                  <h3 className="font-bold">{benefit.title}</h3>

                  <p className="mt-3 text-sm leading-6 text-slate-400">
                    {benefit.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="about" className="relative z-10 px-5 py-24">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-blue-400/20 bg-gradient-to-br from-blue-600/20 via-indigo-600/10 to-purple-600/20 px-6 py-16 text-center md:px-12">

          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-500/20 blur-[80px]" />
          <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-purple-500/15 blur-[80px]" />

          <div className="relative">
            <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/15 text-blue-300">
              <Sparkles size={27} />
            </div>

            <h2 className="text-3xl font-bold md:text-5xl">
              Make your next task easier.
            </h2>

            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-slate-400 md:text-base">
              From image processing and PDF management to
              dedicated image editing tools, discover practical
              online solutions that help you get more done.
            </p>

            <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row">
              <Link
                href="/image-compressor"
                className="inline-flex items-center justify-center gap-3 rounded-xl bg-blue-600 px-7 py-4 text-sm font-bold shadow-xl shadow-blue-600/20 transition hover:-translate-y-1 hover:bg-blue-500"
              >
                Explore Image Tools <ArrowRight size={18} />
              </Link>

              <Link
                href="/background-remover"
                className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/15 bg-white/[0.05] px-7 py-4 text-sm font-bold transition hover:-translate-y-1 hover:bg-white/10"
              >
                Image Editing Studio <WandSparkles size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      
    </main>
  );
}

/* WORKSPACE CARD */
function WorkspaceCard({
  href,
  icon: Icon,
  title,
  description,
  color,
}) {
  const styles = {
    blue: {
      border: "border-blue-400/20 hover:border-blue-400/40",
      icon: "bg-blue-500/15 text-blue-400",
      glow: "from-blue-500/10",
      button: "bg-blue-600 hover:bg-blue-500",
    },
    purple: {
      border: "border-purple-400/20 hover:border-purple-400/40",
      icon: "bg-purple-500/15 text-purple-400",
      glow: "from-purple-500/10",
      button: "bg-purple-600 hover:bg-purple-500",
    },
    cyan: {
      border: "border-cyan-400/20 hover:border-cyan-400/40",
      icon: "bg-cyan-500/15 text-cyan-400",
      glow: "from-cyan-500/10",
      button: "bg-cyan-600 hover:bg-cyan-500",
    },
  };

  const style = styles[color];

  return (
    <Link
      href={href}
      className={`group relative flex min-h-[250px] flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-br ${style.glow} to-transparent p-6 transition duration-300 ${style.border}`}
    >
      <div>
        <div className={`mb-5 flex h-14 w-14 items-center justify-center rounded-2xl ${style.icon}`}>
          <Icon size={29} />
        </div>

        <h3 className="text-xl font-bold">{title}</h3>

        <p className="mt-2 text-sm leading-6 text-slate-400">
          {description}
        </p>
      </div>

      <div className={`mt-6 flex w-fit items-center gap-2 rounded-xl px-4 py-3 text-xs font-bold text-white transition ${style.button}`}>
        Explore Category
        <ArrowRight
          size={15}
          className="transition group-hover:translate-x-1"
        />
      </div>
    </Link>
  );
}
