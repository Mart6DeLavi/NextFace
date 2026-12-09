"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthCard, FormError } from "@/components/AuthCard";
import { useAuth } from "@/components/AuthProvider";
import { errorMessage } from "@/lib/errors";
import { authorizeApplication } from "@/services/api";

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

export default function AuthorizePage() {
  const { user, token, ready } = useAuth();
  const router = useRouter();
  const [params] = useState<Params | null>(readParams);
  const [status, setStatus] = useState<"authorizing" | "error">("authorizing");
  const [error, setError] = useState<string | null>(null);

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

    authorizeApplication(token, {
      clientId: params.clientId,
      redirectUri: params.redirectUri,
      state: params.state,
    })
      .then((response) => {
        window.location.assign(response.redirectUrl);
      })
      .catch((authorizeError) => {
        setStatus("error");
        setError(errorMessage(authorizeError));
      });
  }, [ready, user, token, router, params, invalid]);

  return (
    <AuthCard
      title="Authorizing application"
      subtitle="NextFace is confirming your account before sending you back."
      footer={
        <Link
          href="/dashboard"
          className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          Cancel and return to NextFace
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
      {status === "authorizing" && !invalid ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Redirecting you back to the application…
        </p>
      ) : (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Authorization could not be completed.
        </p>
      )}
    </AuthCard>
  );
}
