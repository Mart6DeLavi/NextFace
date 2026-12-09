"use client";

import { useEffect, useMemo, useState } from "react";

import { FaceCamera } from "@/components/FaceCamera";

type FaceScannerProps = {
  confirmLabel: string;
  busyLabel: string;
  busy: boolean;
  onConfirm: (image: File) => Promise<boolean>;
  size?: "default" | "large";
};

/**
 * Camera workflow: capture a frame, review it, then confirm or retake.
 * The parent owns the request state and error reporting.
 */
export function FaceScanner({
  confirmLabel,
  busyLabel,
  busy,
  onConfirm,
  size = "default",
}: FaceScannerProps) {
  const [image, setImage] = useState<File | null>(null);
  const previewUrl = useMemo(
    () => (image ? URL.createObjectURL(image) : null),
    [image],
  );

  useEffect(
    () => () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    },
    [previewUrl],
  );

  async function confirm() {
    if (!image || busy) {
      return;
    }
    const succeeded = await onConfirm(image);
    if (succeeded) {
      setImage(null);
    }
  }

  return (
    <div className="space-y-3">
      {previewUrl ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- local Blob preview */}
          <img
            src={previewUrl}
            alt="Captured face preview"
            className={`w-full rounded-xl border border-zinc-200 object-cover dark:border-zinc-800 ${
              size === "large" ? "aspect-[4/3]" : "aspect-video"
            }`}
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setImage(null)}
              disabled={busy}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Retake
            </button>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={busy}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? busyLabel : confirmLabel}
            </button>
          </div>
        </div>
      ) : (
        <FaceCamera onCapture={setImage} disabled={busy} size={size} />
      )}

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Keep your face centred, look at the camera and avoid strong backlight.
        Photos are sent to the NextFace backend and are never stored.
      </p>
    </div>
  );
}
