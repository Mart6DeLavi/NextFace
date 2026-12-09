"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  AuthCard,
  FormError,
  SubmitButton,
  TextField,
} from "@/components/AuthCard";
import { useAuth } from "@/components/AuthProvider";
import { FaceScanner } from "@/components/FaceScanner";
import { errorMessage } from "@/lib/errors";

type LoginMode = "password" | "face";

function safeNextPath(): string {
  if (typeof window === "undefined") {
    return "/dashboard";
  }
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//")
    ? next
    : "/dashboard";
}

export default function LoginPage() {
  const { user, ready, login, loginWithFace } = useAuth();
  const router = useRouter();
  const [nextPath] = useState(safeNextPath);
  const [mode, setMode] = useState<LoginMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) {
      router.replace(nextPath);
    }
  }, [ready, user, router, nextPath]);

  function switchMode(next: LoginMode) {
    setMode(next);
    setError(null);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      await login(email.trim(), password);
      router.push(nextPath);
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setPending(false);
    }
  }

  async function onFaceConfirm(image: File): Promise<boolean> {
    if (!email.trim()) {
      setError("Enter the email of your NextFace account first.");
      return false;
    }

    setPending(true);
    setError(null);

    try {
      await loginWithFace(email.trim(), image);
      router.push(nextPath);
      return true;
    } catch (loginError) {
      setError(errorMessage(loginError));
      return false;
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard
      title="Sign in"
      subtitle="Use your NextFace account to continue."
      footer={
        <>
          No account yet?{" "}
          <Link
            href="/register"
            className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
          >
            Create one
          </Link>
        </>
      }
    >
      <div
        role="tablist"
        aria-label="Sign-in method"
        className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "password"}
          onClick={() => switchMode("password")}
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            mode === "password"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "face"}
          onClick={() => switchMode("face")}
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            mode === "face"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          Face
        </button>
      </div>

      <FormError message={error} />

      {mode === "password" ? (
        <form onSubmit={onSubmit} className="space-y-4">
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
          />
          <SubmitButton pending={pending}>Sign in</SubmitButton>
        </form>
      ) : (
        <div className="space-y-4">
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
          <FaceScanner
            confirmLabel="Sign in with this photo"
            busyLabel="Checking your face…"
            busy={pending}
            onConfirm={onFaceConfirm}
          />
        </div>
      )}
    </AuthCard>
  );
}
