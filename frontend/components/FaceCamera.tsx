"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type CameraStatus = "idle" | "starting" | "active" | "error";

function cameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotAllowedError":
      case "SecurityError":
        return "Camera permission was denied. Allow access in the browser and try again.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "No camera was found on this device.";
      case "NotReadableError":
        return "The camera is already in use by another application.";
      case "OverconstrainedError":
        return "The camera does not support the requested settings.";
      default:
        break;
    }
  }
  return "The camera could not be started.";
}

type FaceCameraProps = {
  onCapture: (image: File) => void;
  disabled?: boolean;
  size?: "default" | "large";
};

/**
 * Requests camera access, shows a live preview and captures a single JPEG frame.
 * The stream is released when a frame is captured or the component unmounts.
 */
export function FaceCamera({
  onCapture,
  disabled = false,
  size = "default",
}: FaceCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => stopStream, [stopStream]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setError("This browser does not support camera access.");
      return;
    }

    setStatus("starting");
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setStatus("active");
    } catch (cameraError) {
      stopStream();
      setStatus("error");
      setError(cameraErrorMessage(cameraError));
    }
  }, [stopStream]);

  const stop = useCallback(() => {
    stopStream();
    setStatus("idle");
  }, [stopStream]);

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setError("The camera is not ready yet. Wait a moment and try again.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("This browser cannot capture the camera frame.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );

    if (!blob) {
      setError("The captured frame could not be encoded.");
      return;
    }

    stop();
    onCapture(new File([blob], "face.jpg", { type: "image/jpeg" }));
  }, [onCapture, stop]);

  return (
    <div className="space-y-3">
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800 ${
          size === "large" ? "aspect-[4/3]" : "aspect-video"
        }`}
      >
        {/* Some browsers mirror the user-facing preview; flip it back so the
            preview matches the captured frame (capture reads the raw stream). */}
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="Camera preview"
          className={`size-full -scale-x-100 object-cover ${status === "active" ? "" : "hidden"}`}
        />
        {status !== "active" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <span
              aria-hidden
              className="flex size-12 items-center justify-center rounded-full border border-zinc-700 text-zinc-400"
            >
              <svg viewBox="0 0 24 24" fill="none" className="size-6">
                <path
                  d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1l1-2h7l1 2h1A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <circle cx="12" cy="13" r="3.5" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </span>
            <p className="text-sm text-zinc-400">
              {status === "starting"
                ? "Requesting camera permission…"
                : "Start the camera to scan your face."}
            </p>
            {status === "idle" && (
              <button
                type="button"
                onClick={() => void start()}
                disabled={disabled}
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Start camera
              </button>
            )}
            {status === "error" && (
              <button
                type="button"
                onClick={() => void start()}
                disabled={disabled}
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      {status === "active" && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void capture()}
            disabled={disabled}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Capture photo
          </button>
          <button
            type="button"
            onClick={stop}
            disabled={disabled}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Stop camera
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
