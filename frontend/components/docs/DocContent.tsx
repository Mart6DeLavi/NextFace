import Image from "next/image";

import { CodeTabs } from "@/components/docs/CodeTabs";
import type { DocBlock } from "@/content/docs";
import { headingId } from "@/lib/docs";

export function DocContent({ blocks }: { blocks: DocBlock[] }) {
  return (
    <div>
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return (
              <h2
                key={index}
                id={headingId(block.text)}
                className="mt-10 scroll-mt-28 text-xl font-semibold tracking-tight text-zinc-900 first:mt-0 dark:text-zinc-50"
              >
                {block.text}
              </h2>
            );
          case "paragraph":
            return (
              <p key={index} className="mt-4 text-[15px] leading-7 text-zinc-700 dark:text-zinc-300">
                {block.text}
              </p>
            );
          case "list":
            return (
              <ul key={index} className="mt-4 space-y-2 text-[15px] leading-7 text-zinc-700 dark:text-zinc-300">
                {block.items.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-indigo-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            );
          case "code":
            return <CodeTabs key={index} samples={block.samples} />;
          case "note":
            return (
              <aside
                key={index}
                className={
                  block.tone === "warning"
                    ? "mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                    : "mt-5 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm leading-6 text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200"
                }
              >
                {block.title ? <p className="font-semibold">{block.title}</p> : null}
                <p className={block.title ? "mt-1" : undefined}>{block.text}</p>
              </aside>
            );
          case "diagram":
            return (
              <div key={index} className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{block.title}</p>
                <ol className="mt-4 space-y-3">
                  {block.steps.map((step, stepIndex) => (
                    <li key={step} className="flex items-start gap-3 text-sm text-zinc-700 dark:text-zinc-300">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                        {stepIndex + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            );
          case "image":
            return (
              <figure key={index} className="mt-6">
                <Image
                  src={block.src}
                  alt={block.alt}
                  width={960}
                  height={420}
                  className="w-full rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  unoptimized
                />
                {block.caption ? (
                  <figcaption className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    {block.caption}
                  </figcaption>
                ) : null}
              </figure>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
