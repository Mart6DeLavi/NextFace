"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/AuthProvider";
import { FaceScanner } from "@/components/FaceScanner";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import {
  deleteFaceProfile,
  enrollFace,
  type FaceProfileStatus,
  getFaceProfile,
} from "@/services/api";

export default function SettingsPage() {
  const { user, token, ready } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<FaceProfileStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login");
    }
  }, [ready, user, router]);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;

    async function loadProfile() {
      try {
        const status = await getFaceProfile(token as string);
        if (!cancelled) {
          setProfile(status);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(errorMessage(loadError));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const onEnroll = useCallback(
    async (image: File): Promise<boolean> => {
      if (!token) {
        return false;
      }

      const updating = Boolean(profile?.enrolled);
      setBusy(true);
      setError(null);
      setNotice(null);

      try {
        const result = await enrollFace(token, image, updating);
        setProfile({ enrolled: true, updatedAt: result.updatedAt });
        setNotice(updating ? "Face profile updated." : "Face profile enrolled.");
        return true;
      } catch (enrollError) {
        setError(errorMessage(enrollError));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [profile?.enrolled, token],
  );

  const onDelete = useCallback(async () => {
    if (!token) {
      return;
    }
    if (
      !window.confirm(
        "Delete your face profile? You will no longer be able to sign in with your face.",
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      await deleteFaceProfile(token);
      setProfile({ enrolled: false, updatedAt: null });
      setNotice("Face profile deleted.");
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    } finally {
      setBusy(false);
    }
  }, [token]);

  if (!ready || !user) {
    return (
      <main className="flex flex-1 items-center justify-center px-6 py-16 text-sm text-zinc-500 dark:text-zinc-400">
        Loading your account…
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <Link
        href="/dashboard"
        className="text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        ← Back to dashboard
      </Link>

      <div className="mt-6">
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
          Settings
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Face profile
        </h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Enroll, update or remove the biometric profile used for face sign-in.
        </p>
      </div>

      <section className="mt-8 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {loading ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Checking enrollment status…
          </p>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
                  profile?.enrolled
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                <span
                  aria-hidden
                  className={`size-1.5 rounded-full ${
                    profile?.enrolled ? "bg-emerald-500" : "bg-zinc-400"
                  }`}
                />
                {profile?.enrolled ? "Enrolled" : "Not enrolled"}
              </span>
              {profile?.enrolled && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Last updated {formatDate(profile.updatedAt)}
                </p>
              )}
            </div>

            {notice && (
              <p
                role="status"
                className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                {notice}
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
              >
                {error}
              </p>
            )}

            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {profile?.enrolled ? "Replace the enrolled face" : "Enroll your face"}
              </h2>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {profile?.enrolled
                  ? "Capture a new photo to replace the stored embedding."
                  : "Capture a photo to enable face sign-in for this account."}
              </p>
              <div className="mt-4">
                <FaceScanner
                  size="large"
                  confirmLabel={
                    profile?.enrolled ? "Replace face profile" : "Enroll face"
                  }
                  busyLabel="Saving your face profile…"
                  busy={busy}
                  onConfirm={onEnroll}
                />
              </div>
            </div>

            {profile?.enrolled && (
              <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Remove the profile
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Face sign-in will stop working until you enroll again.
                </p>
                <button
                  type="button"
                  onClick={() => void onDelete()}
                  disabled={busy}
                  className="mt-3 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  Delete face profile
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
