"use client";

import { useCallback, useEffect, useState } from "react";

export interface LocalMedia {
  stream: MediaStream | null;
  status: "loading" | "ready" | "unavailable";
  error: string | null;
  micOn: boolean;
  cameraOn: boolean;
  hasMic: boolean;
  hasCamera: boolean;
  toggleMic: () => void;
  /** The mentor muted everybody. */
  muteMic: () => void;
  toggleCamera: () => void;
}

/**
 * Camera and microphone, asked once when the call page opens. `startOff`: in a
 * group each person decides when to be seen and heard.
 */
export function useLocalMedia({
  startOff = false,
}: { startOff?: boolean } = {}): LocalMedia {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<LocalMedia["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(!startOff);
  const [cameraOn, setCameraOn] = useState(!startOff);

  useEffect(() => {
    let cancelled = false;
    let acquired: MediaStream | null = null;

    async function acquire() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("unavailable");
        setCameraOn(false);
        setError(
          "Este navegador no permite videollamadas. Usa Chrome, Edge, Firefox o Safari actualizados.",
        );
        return;
      }
      try {
        acquired = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
      } catch (first) {
        // No camera (or it is busy): try with the microphone only.
        try {
          acquired = await navigator.mediaDevices.getUserMedia({ audio: true });
          setError(
            "No pudimos usar la cámara; entrarás solo con audio. " +
              mediaErrorHint(first),
          );
        } catch (second) {
          if (!cancelled) {
            setStatus("unavailable");
            setCameraOn(false);
            setMicOn(false);
            setError(
              `No pudimos usar la cámara ni el micrófono. ${mediaErrorHint(second)} Igual puedes entrar para ver y escuchar.`,
            );
          }
          return;
        }
      }
      if (cancelled) {
        acquired.getTracks().forEach((track) => track.stop());
        return;
      }
      if (startOff) {
        acquired.getTracks().forEach((track) => (track.enabled = false));
      }
      setStream(acquired);
      setCameraOn(!startOff && acquired.getVideoTracks().length > 0);
      setStatus("ready");
    }

    void acquire();
    return () => {
      cancelled = true;
      acquired?.getTracks().forEach((track) => track.stop());
    };
  }, [startOff]);

  const muteMic = useCallback(() => setMicOn(false), []);
  const hasMic = (stream?.getAudioTracks().length ?? 0) > 0;
  const hasCamera = (stream?.getVideoTracks().length ?? 0) > 0;

  return {
    stream,
    status,
    error,
    micOn: hasMic && micOn,
    cameraOn: hasCamera && cameraOn,
    hasMic,
    hasCamera,
    muteMic,
    toggleMic: () => {
      const next = !micOn;
      stream?.getAudioTracks().forEach((track) => (track.enabled = next));
      setMicOn(next);
    },
    toggleCamera: () => {
      const next = !cameraOn;
      stream?.getVideoTracks().forEach((track) => (track.enabled = next));
      setCameraOn(next);
    },
  };
}

function mediaErrorHint(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError") {
    return "Da permiso a la cámara y al micrófono desde el candado de la barra de direcciones y recarga la página.";
  }
  if (name === "NotFoundError") {
    return "No encontramos el dispositivo.";
  }
  if (name === "NotReadableError") {
    return "Otra aplicación lo está usando; ciérrala y recarga.";
  }
  return "";
}
