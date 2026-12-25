
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Menu,
  X,
  Home,
  Image as ImageIcon,
  FileText,
  WandSparkles,
} from "lucide-react";

const navLinks = [
  {
    name: "Home",
    href: "/",
    icon: Home,
  },
  {
    name: "Image Tools",
    href: "/image-compressor",
    icon: ImageIcon,
  },
  {
    name: "PDF Tools",
    href: "/pdf-converter",
    icon: FileText,
  },
  {
    name: "Background Studio",
    href: "/background-remover",
    icon: WandSparkles,
  },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (href) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const closeMenu = () => {
    setMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#080d1c]/90 shadow-lg shadow-black/10 backdrop-blur-2xl">

      {/* TOP ACCENT */}
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-blue-500/70 to-transparent" />

      <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">

        {/* BRAND */}
        <Link
          href="/"
          onClick={closeMenu}
          className="group flex shrink-0 items-center gap-2.5"
        >
          <motion.div
            whileHover={{ scale: 1.07, rotate: -3 }}
            transition={{ duration: 0.2 }}
            className="relative flex h-11 w-11 items-center justify-center"
          >
            <div className="absolute inset-0 rounded-xl bg-blue-500/20 blur-lg transition group-hover:bg-blue-400/30" />

            <Image
              src="/main.png"
              alt="DigiTool Logo"
              width={44}
              height={44}
              priority
              className="relative h-11 w-11 object-contain"
            />
          </motion.div>

          <div>
            <span className="block text-xl font-bold tracking-tight text-white">
              Digi<span className="text-blue-400">Tool</span>
            </span>

            <p className="text-[9px] font-semibold tracking-[0.19em] text-slate-500">
              SMART TOOLS. SIMPLIFIED.
            </p>
          </div>
        </Link>

        {/* DESKTOP NAVIGATION */}
        <div className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-blue-500/10 text-blue-300"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                <Icon
                  size={17}
                  className={active ? "text-blue-400" : ""}
                />

                {link.name}

                {active && (
                  <motion.div
                    layoutId="navbar-active"
                    className="absolute -bottom-[11px] left-4 right-4 h-[2px] rounded-full bg-blue-400"
                  />
                )}
              </Link>
            );
          })}
        </div>

        {/* MOBILE MENU BUTTON */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={
            menuOpen
              ? "Close navigation menu"
              : "Open navigation menu"
          }
          aria-expanded={menuOpen}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-200 transition hover:border-blue-400/30 hover:bg-white/10 md:hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={menuOpen ? "close" : "open"}
              initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
              transition={{ duration: 0.15 }}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </motion.span>
          </AnimatePresence>
        </button>
      </nav>

      {/* MOBILE NAVIGATION */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-t border-white/[0.08] bg-[#0b1222] md:hidden"
          >
            <div className="mx-auto max-w-7xl space-y-2 px-4 py-4 sm:px-6">

              {navLinks.map((link) => {
                const Icon = link.icon;
                const active = isActive(link.href);

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={closeMenu}
                    className={`flex items-center justify-between rounded-xl px-4 py-3.5 text-sm font-semibold transition ${
                      active
                        ? "border border-blue-500/20 bg-blue-500/10 text-blue-300"
                        : "text-slate-300 hover:bg-white/[0.04]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        size={19}
                        className={active ? "text-blue-400" : ""}
                      />
                      {link.name}
                    </span>
                  </Link>
                );
              })}

              {/* MOBILE BRAND FOOTER */}
              <div className="mt-4 flex items-center justify-center gap-2 border-t border-white/[0.07] pt-5 text-[10px] font-semibold tracking-widest text-slate-500">
                <WandSparkles size={13} className="text-blue-400" />
                SMART TOOLS. SIMPLIFIED.
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
