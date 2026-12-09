"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthCard, FormError } from "@/components/AuthCard";
import { useAuth } from "@/components/AuthProvider";
import { errorMessage } from "@/lib/errors";
import {
  type AuthorizationContext,
  authorizeApplication,
  getAuthorizationContext,
} from "@/services/api";

type Params = {
  clientId: string | null;
  redirectUri: string | null;
  state: string | null;
};

function readParams(): Params | null {
  if (typeof window === "undefined") {
    return null;
  }
  const search = new URLSearchParams(window.location.search);
  return {
    clientId: search.get("client_id"),
    redirectUri: search.get("redirect_uri"),
    state: search.get("state"),
  };
}

const primaryButton =
  "w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButton =
  "w-full rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800/60";

export default function AuthorizePage() {
  const { user, token, ready } = useAuth();
  const router = useRouter();
  const [params] = useState<Params | null>(readParams);
  const [context, setContext] = useState<AuthorizationContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const invalid = params !== null && (!params.clientId || !params.redirectUri);

  useEffect(() => {
    if (!ready) {
      return;
    }
    if (!user) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (!token || !params || invalid || !params.clientId || !params.redirectUri) {
      return;
    }

    getAuthorizationContext(token, {
      clientId: params.clientId,
      redirectUri: params.redirectUri,
    })
      .then(setContext)
      .catch((contextError) => {
        setError(errorMessage(contextError));
      });
  }, [ready, user, token, router, params, invalid]);

  async function decide(deny: boolean) {
    if (!token || !params?.clientId || !params.redirectUri) {
      return;
    }
    setPending(true);
    setError(null);

    try {
      const response = await authorizeApplication(token, {
        clientId: params.clientId,
        redirectUri: params.redirectUri,
        state: params.state,
        deny,
      });
      window.location.assign(response.redirectUrl);
    } catch (authorizeError) {
      setError(errorMessage(authorizeError));
      setPending(false);
    }
  }

  if (!ready || !user) {
    return (
      <AuthCard
        title="Authorizing application"
        subtitle="Checking your NextFace session."
        footer={<span>You will be redirected to sign in.</span>}
      >
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Loading…</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={context ? `Continue to ${context.applicationName}` : "Authorize application"}
      subtitle="NextFace will share your email address and a one-time authorization code."
      footer={
        <Link
          href="/dashboard"
          className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          Back to NextFace
        </Link>
      }
    >
      <FormError
        message={
          invalid
            ? "The authorization request is missing client_id or redirect_uri."
            : error
        }
      />

      {invalid || error ? null : context ? (
        <div className="space-y-4">
          <dl className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-800/40">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Signed in as</dt>
              <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                {user.email}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Application</dt>
              <dd className="text-zinc-700 dark:text-zinc-300">
                {context.applicationName}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => decide(false)}
            disabled={pending}
            className={primaryButton}
          >
            {pending ? "Please wait…" : "Continue"}
          </button>
          <button
            type="button"
            onClick={() => decide(true)}
            disabled={pending}
            className={secondaryButton}
          >
            Cancel
          </button>
        </div>
      ) : (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Loading application details…
        </p>
      )}
    </AuthCard>
  );
}
