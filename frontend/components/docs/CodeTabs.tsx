"use client";

import { useState } from "react";

import { CopyButton } from "@/components/CopyButton";
import type { CodeSample } from "@/content/docs";

export function CodeTabs({ samples }: { samples: CodeSample[] }) {
  const [active, setActive] = useState(0);
  const sample = samples[Math.min(active, samples.length - 1)];

  return (
    <figure className="my-5 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2">
        <div role="tablist" aria-label="Code language" className="flex flex-wrap gap-1">
          {samples.map((item, index) => (
            <button
              key={item.label}
              role="tab"
              type="button"
              aria-selected={index === active}
              onClick={() => setActive(index)}
              className={
                index === active
                  ? "rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-50"
                  : "rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-200"
              }
            >
              {item.label}
            </button>
          ))}
        </div>
        <CopyButton
          value={sample.code}
          className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
        />
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-relaxed text-zinc-100">
        <code>{sample.code}</code>
      </pre>
    </figure>
  );
}
