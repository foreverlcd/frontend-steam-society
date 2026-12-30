"use client";

import {
  Fallback,
  MediaToggles,
  Shell,
  VideoTile,
} from "@/components/call/call-parts";
import { CallRules, PreCallCheck } from "@/components/call/pre-call-check";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { CallInfo } from "@/lib/api/calls";
import type { LocalMedia } from "@/lib/call/use-local-media";

const timeFormat = new Intl.DateTimeFormat("es-PE", {
  hour: "2-digit",
  minute: "2-digit",
});

/** Try the camera and microphone before entering. */
export function CallLobby({
  info,
  media,
  onJoin,
  joining = false,
  error = null,
}: {
  info: CallInfo;
  media: LocalMedia;
  onJoin: () => void;
  joining?: boolean;
  error?: string | null;
}) {
  return (
    <Shell title={info.offeringTitle} subtitle={`Con ${info.peerName}`}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start">
        <div className="bg-ink relative aspect-video overflow-hidden rounded-2xl">
          <VideoTile
            stream={media.stream}
            muted
            mirrored
            hidden={!media.cameraOn}
          />
          {!media.cameraOn ? (
            <p className="absolute inset-0 grid place-items-center text-sm text-white/80">
              {media.status === "loading"
                ? "Activando la cámara…"
                : "Cámara apagada"}
            </p>
          ) : null}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
            <MediaToggles media={media} />
          </div>
        </div>

        <div className="space-y-4">
          <p className="text-ink text-sm font-medium">
            De {timeFormat.format(new Date(info.startsAt))} a{" "}
            {timeFormat.format(new Date(info.endsAt))}
          </p>
          <p className="text-muted text-sm">
            {info.kind === "group"
              ? "Es una reunión con varias personas; no se graba."
              : `La llamada es solo entre tú y ${info.peerName}; no se graba.`}
          </p>
          {info.kind === "group" && info.role === "mentee" ? (
            <p className="text-muted text-sm">
              Entras con la cámara y el micrófono apagados; enciéndelos cuando
              quieras. Las demás verán tu nombre y la inicial de tu apellido.
            </p>
          ) : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          {media.error ? <Alert tone="error">{media.error}</Alert> : null}
          <Button
            type="button"
            size="lg"
            className="w-full"
            disabled={media.status === "loading"}
            loading={joining}
            onClick={onJoin}
          >
            {info.kind === "group"
              ? "Entrar a la reunión"
              : "Unirme a la llamada"}
          </Button>
          {media.hasMic && media.cameraOn ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => {
                media.toggleCamera();
                onJoin();
              }}
            >
              Entrar solo con audio
            </Button>
          ) : null}
          <PreCallCheck
            stream={media.stream}
            micOn={media.micOn}
            iceServers={info.room ? null : info.iceServers}
          />
          <CallRules />
          {info.meetingUrl ? <Fallback url={info.meetingUrl} /> : null}
        </div>
      </div>
    </Shell>
  );
}
