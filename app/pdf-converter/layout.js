import AdSlot from "@/components/AdSlot";

export default function ToolLayout({ children }) {
  return (
    <div className="w-full">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(250px,1fr)_minmax(0,1100px)_minmax(250px,1fr)] gap-5">

        {/* Desktop Left Ad */}
        <aside className="hidden lg:block">
          <div className="sticky top-5 w-full">
            <AdSlot />
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 w-full">
          {children}
        </main>

        {/* Desktop Right Ad */}
        <aside className="hidden lg:block">
          <div className="sticky top-5 w-full">
            <AdSlot />
          </div>
        </aside>

      </div>
    </div>
  );
}