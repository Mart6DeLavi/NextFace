"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type DocLink = {
  slug: string;
  title: string;
  description: string;
  category: string;
};

function groupDocs(items: DocLink[]) {
  const groups = new Map<string, DocLink[]>();
  for (const item of items) {
    const group = groups.get(item.category) ?? [];
    group.push(item);
    groups.set(item.category, group);
  }
  return [...groups.entries()];
}

function Nav({
  items,
  query,
  onNavigate,
}: {
  items: DocLink[];
  query: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? items.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle),
      )
    : items;

  return (
    <nav aria-label="Documentation" className="space-y-6">
      {groupDocs(filtered).map(([category, entries]) => (
        <div key={category}>
          <p className="px-2 text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            {category}
          </p>
          <ul className="mt-2 space-y-0.5">
            {entries.map((item) => {
              const href = `/docs/${item.slug}`;
              const active = pathname === href;
              return (
                <li key={item.slug}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "block rounded-lg bg-indigo-50 px-2.5 py-1.5 text-sm font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                        : "block rounded-lg px-2.5 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    }
                  >
                    {item.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {filtered.length === 0 ? (
        <p className="px-2 text-sm text-zinc-500 dark:text-zinc-400">No matches.</p>
      ) : null}
    </nav>
  );
}

export function DocsSidebar({ items }: { items: DocLink[] }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const search = (
    <input
      type="search"
      value={query}
      onChange={(event) => setQuery(event.target.value)}
      placeholder="Search docs"
      aria-label="Search documentation"
      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
    />
  );

  return (
    <>
      <div className="flex items-center justify-between gap-3 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
        >
          Browse docs
        </button>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2">
          {search}
          <div className="mt-6">
            <Nav items={items} query={query} />
          </div>
        </div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close documentation navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-zinc-900/50 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 w-80 max-w-[85vw] overflow-y-auto bg-white p-4 shadow-xl dark:bg-zinc-950">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Docs</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Close
              </button>
            </div>
            <div className="mt-4">{search}</div>
            <div className="mt-6">
              <Nav items={items} query={query} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
