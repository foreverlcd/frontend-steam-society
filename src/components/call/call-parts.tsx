"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { buttonClassName } from "@/components/ui/button";
import type { LocalMedia } from "@/lib/call/use-local-media";
import { cn } from "@/lib/cn";

export function MediaToggles({ media }: { media: LocalMedia }) {
  return (
    <>
      <ControlButton
        pressed={!media.micOn}
        disabled={!media.hasMic}
        label={media.micOn ? "Silenciar micrófono" : "Activar micrófono"}
        onClick={media.toggleMic}
      >
        <MicIcon off={!media.micOn} />
      </ControlButton>
      <ControlButton
        pressed={!media.cameraOn}
        disabled={!media.hasCamera}
        label={media.cameraOn ? "Apagar cámara" : "Encender cámara"}
        onClick={media.toggleCamera}
      >
        <CameraIcon off={!media.cameraOn} />
      </ControlButton>
    </>
  );
}

export function ControlButton({
  pressed,
  disabled,
  label,
  onClick,
  children,
}: {
  pressed: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-12 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40",
        pressed
          ? "bg-danger-600 hover:bg-danger-700 text-white"
          : "bg-white/15 text-white hover:bg-white/25",
      )}
    >
      {children}
    </button>
  );
}

export function VideoTile({
  stream,
  muted = false,
  mirrored = false,
  hidden = false,
  fit = "cover",
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
  hidden?: boolean;
  /** `contain` never crops (the other person, a shared screen). */
  fit?: "cover" | "contain";
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={cn(
        "h-full w-full",
        fit === "cover" ? "object-cover" : "object-contain",
        mirrored && "-scale-x-100",
        hidden && "invisible",
      )}
    />
  );
}

export function Shell({
  title,
  subtitle,
  children,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-5 py-6">
      <Link
        href="/dashboard/bookings"
        className="text-brand-700 hover:bg-brand-50 focus-visible:ring-brand-500 -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Mis sesiones
      </Link>
      {title ? (
        <header>
          <p className="text-brand-700 text-xs font-semibold tracking-wide uppercase">
            Videollamada
          </p>
          <h1 className="text-ink mt-1 text-2xl font-semibold">{title}</h1>
          {subtitle ? (
            <p className="text-muted mt-1 text-sm">{subtitle}</p>
          ) : null}
        </header>
      ) : null}
      {children}
    </main>
  );
}

export function BackLink() {
  return (
    <Link
      href="/dashboard/bookings"
      className={buttonClassName({
        variant: "secondary",
        className: "w-fit",
      })}
    >
      Ir a mis sesiones
    </Link>
  );
}

export function Fallback({
  url,
  dark = false,
}: {
  url: string;
  dark?: boolean;
}) {
  return (
    <p className={cn("text-sm", dark ? "text-white/80" : "text-muted")}>
      ¿Problemas con la llamada?{" "}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className={cn(
          "font-semibold underline",
          dark ? "text-white" : "text-brand-700",
        )}
      >
        Usa el enlace alternativo de la mentora
      </a>
    </p>
  );
}

function MicIcon({ off }: { off: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

function CameraIcon({ off }: { off: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path d="M16 10l5-3v10l-5-3" />
      {off ? <path d="M3 3l18 18" /> : null}
    </svg>
  );
}

export function ScreenIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4M9 10l3-3 3 3M12 7v6" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </svg>
  );
}

export function ChatButton({
  open,
  unread,
  onClick,
}: {
  open: boolean;
  unread: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={open}
      aria-label={unread > 0 ? `Chat, ${unread} mensajes sin leer` : "Chat"}
      title="Chat"
      className={cn(
        "relative grid size-12 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
        open
          ? "bg-brand-600 hover:bg-brand-700"
          : "bg-white/15 hover:bg-white/25",
      )}
    >
      <ChatIcon />
      {unread > 0 ? (
        <span className="bg-danger-600 absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </button>
  );
}

export function HangUpButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-danger-600 hover:bg-danger-700 min-h-11 rounded-full px-5 py-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
    >
      {label}
    </button>
  );
}
