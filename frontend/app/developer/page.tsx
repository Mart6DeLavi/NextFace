"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { CopyButton } from "@/components/CopyButton";
import { FormError, TextField } from "@/components/AuthCard";
import { useAuth } from "@/components/AuthProvider";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import {
  type Application,
  createApplication,
  deleteApplication,
  listApplications,
  rotateApplicationSecret,
} from "@/services/api";

const primaryButton =
  "rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButton =
  "rounded-xl border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800/60";

export default function DeveloperPage() {
  const { user, token, ready } = useAuth();
  const router = useRouter();

  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [secret, setSecret] = useState<{ name: string; value: string } | null>(
    null,
  );

  const [name, setName] = useState("");
  const [redirectUrl, setRedirectUrl] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login?next=%2Fdeveloper");
    }
  }, [ready, user, router]);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;

    listApplications(token)
      .then((items) => {
        if (!cancelled) {
          setApplications(items);
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(errorMessage(loadError));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      return;
    }

    setCreating(true);
    setError(null);
    setNotice(null);

    try {
      const created = await createApplication(token, { name, redirectUrl });
      setApplications((current) => [created, ...current]);
      setSecret({ name: created.name, value: created.clientSecret });
      setName("");
      setRedirectUrl("");
    } catch (createError) {
      setError(errorMessage(createError));
    } finally {
      setCreating(false);
    }
  }

  async function onRotate(application: Application) {
    if (!token) {
      return;
    }
    if (
      !window.confirm(
        `Generate a new Client Secret for "${application.name}"? The current secret stops working immediately.`,
      )
    ) {
      return;
    }

    setBusyId(application.id);
    setError(null);
    setNotice(null);

    try {
      const rotated = await rotateApplicationSecret(token, application.id);
      setSecret({ name: application.name, value: rotated.clientSecret });
      setNotice("A new Client Secret was generated.");
    } catch (rotateError) {
      setError(errorMessage(rotateError));
    } finally {
      setBusyId(null);
    }
  }

  async function onDelete(application: Application) {
    if (!token) {
      return;
    }
    if (
      !window.confirm(
        `Delete "${application.name}"? Existing authorization codes are removed too.`,
      )
    ) {
      return;
    }

    setBusyId(application.id);
    setError(null);
    setNotice(null);

    try {
      await deleteApplication(token, application.id);
      setApplications((current) =>
        current.filter((item) => item.id !== application.id),
      );
      setNotice(`Deleted "${application.name}".`);
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    } finally {
      setBusyId(null);
    }
  }

  if (!ready || !user) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-16 text-sm text-zinc-500 dark:text-zinc-400">
        Loading the Developer Portal…
      </main>
    );
  }

  return (
    <main className="w-full flex-1 px-4 py-12 sm:px-8 lg:px-12">
      <div>
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
          Developer Portal
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Applications
        </h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Register a website that will use NextFace for sign-in. The Client
          Secret is shown once and must stay on your server.
        </p>
      </div>

      <form
        onSubmit={onCreate}
        className="mt-8 grid gap-4 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm md:grid-cols-[1fr_1.4fr_auto] md:items-end dark:border-zinc-800 dark:bg-zinc-900"
      >
        <TextField
          label="Application name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="My website"
          required
          maxLength={100}
        />
        <TextField
          label="Redirect URL"
          name="redirectUrl"
          type="url"
          value={redirectUrl}
          onChange={(event) => setRedirectUrl(event.target.value)}
          placeholder="https://example.com/callback"
          required
          maxLength={2048}
        />
        <button type="submit" disabled={creating} className={primaryButton}>
          {creating ? "Creating…" : "Create application"}
        </button>
      </form>

      {error ? (
        <div className="mt-6">
          <FormError message={error} />
        </div>
      ) : null}

      {notice ? (
        <p className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {notice}
        </p>
      ) : null}

      {secret ? (
        <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/30">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            Client Secret for {secret.name}
          </p>
          <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
            Copy it now — it cannot be shown again.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="break-all rounded-lg bg-white px-3 py-2 text-xs text-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
              {secret.value}
            </code>
            <CopyButton value={secret.value} />
          </div>
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Connected applications
        </h2>

        {loading ? (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            Loading applications…
          </p>
        ) : applications.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            No applications yet. Create one above to get a Client ID and Secret.
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {applications.map((application) => (
              <li
                key={application.id}
                className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {application.name}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Created {formatDate(application.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      application.enabled
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {application.enabled ? "Active" : "Disabled"}
                  </span>
                </div>

                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Client ID</dt>
                    <dd className="flex items-center gap-2">
                      <code className="break-all text-zinc-800 dark:text-zinc-200">
                        {application.clientId}
                      </code>
                      <CopyButton value={application.clientId} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500 dark:text-zinc-400">Redirect URL</dt>
                    <dd className="mt-1 break-all font-mono text-zinc-700 dark:text-zinc-300">
                      {application.redirectUrl}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onRotate(application)}
                    disabled={busyId === application.id}
                    className={secondaryButton}
                  >
                    Rotate secret
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(application)}
                    disabled={busyId === application.id}
                    className="rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
