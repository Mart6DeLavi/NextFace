import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DocContent } from "@/components/docs/DocContent";
import { DocsSidebar, type DocLink } from "@/components/docs/DocsSidebar";
import { docNeighbours, docs, getDoc } from "@/content/docs";
import { headingId } from "@/lib/docs";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return docs.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = getDoc(slug);
  return doc
    ? { title: `${doc.title} — NextFace docs`, description: doc.description }
    : { title: "Docs — NextFace" };
}

const links: DocLink[] = docs.map(({ slug, title, description, category }) => ({
  slug,
  title,
  description,
  category,
}));

export default async function DocPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const doc = getDoc(slug);

  if (!doc) {
    notFound();
  }

  const { previous, next } = docNeighbours(slug);
  const headings = doc.blocks.filter((block) => block.type === "heading");

  return (
    <main className="w-full flex-1 px-4 py-10 sm:px-8 lg:px-12">
      <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_200px]">
        <DocsSidebar items={links} />

        <article className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-xs text-zinc-500 dark:text-zinc-400">
            <Link href="/docs" className="hover:text-zinc-900 dark:hover:text-zinc-100">
              Docs
            </Link>
            <span aria-hidden className="mx-1.5">
              /
            </span>
            <span>{doc.category}</span>
            <span aria-hidden className="mx-1.5">
              /
            </span>
            <span className="text-zinc-900 dark:text-zinc-100">{doc.title}</span>
          </nav>

          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
            {doc.title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            {doc.description}
          </p>

          <div className="mt-8 max-w-3xl">
            <DocContent blocks={doc.blocks} />
          </div>

          <div className="mt-12 grid max-w-3xl gap-4 border-t border-zinc-200 pt-6 sm:grid-cols-2 dark:border-zinc-800">
            {previous ? (
              <Link
                href={`/docs/${previous.slug}`}
                className="rounded-2xl border border-zinc-200 p-4 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-zinc-800 dark:hover:border-indigo-700 dark:hover:bg-indigo-500/5"
              >
                <span className="text-xs text-zinc-500 dark:text-zinc-400">Previous</span>
                <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {previous.title}
                </p>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                href={`/docs/${next.slug}`}
                className="rounded-2xl border border-zinc-200 p-4 text-right transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-zinc-800 dark:hover:border-indigo-700 dark:hover:bg-indigo-500/5"
              >
                <span className="text-xs text-zinc-500 dark:text-zinc-400">Next</span>
                <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {next.title}
                </p>
              </Link>
            ) : null}
          </div>
        </article>

        <aside className="hidden xl:block">
          <div className="sticky top-24">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              On this page
            </p>
            <ul className="mt-3 space-y-2 border-l border-zinc-200 pl-3 dark:border-zinc-800">
              {headings.map((heading) =>
                heading.type === "heading" ? (
                  <li key={heading.text}>
                    <a
                      href={`#${headingId(heading.text)}`}
                      className="text-sm text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                      {heading.text}
                    </a>
                  </li>
                ) : null,
              )}
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
