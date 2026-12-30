"use client";

import { useCallback, useEffect, useState } from "react";
import { CallChat } from "@/components/call/call-chat";
import { CallFinished, type Finish } from "@/components/call/call-finished";
import { CallLobby } from "@/components/call/call-lobby";
import {
  BackLink,
  ChatButton,
  ControlButton,
  Fallback,
  HangUpButton,
  MediaToggles,
  ScreenIcon,
  Shell,
  VideoTile,
} from "@/components/call/call-parts";
import { RoomCall } from "@/components/call/room-call";
import { ReportDialog } from "@/components/safety/report-dialog";
import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { getCall, type CallInfo } from "@/lib/api/calls";
import { isApiError } from "@/lib/api/client";
import { getGroupCall } from "@/lib/api/group-sessions";
import { useCall, type CallPhase } from "@/lib/call/use-call";
import { useLocalMedia } from "@/lib/call/use-local-media";
import { usePeerReport } from "@/lib/call/use-peer-report";

/** After this long without connecting, suggest another network. */
const SLOW_CONNECT_MS = 20_000;

const timeFormat = new Intl.DateTimeFormat("es-PE", {
  hour: "2-digit",
  minute: "2-digit",
});
const dateTimeFormat = new Intl.DateTimeFormat("es-PE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; info: CallInfo; loadedAt: number };

/** With a booking, or with the group session for the mentor who runs it. */
export function CallView(props: { bookingId: string } | { groupId: string }) {
  const bookingId = "bookingId" in props ? props.bookingId : null;
  const id = "bookingId" in props ? props.bookingId : props.groupId;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    (bookingId
      ? getCall(bookingId, controller.signal)
      : getGroupCall(id, controller.signal)
    )
      .then((info) => setState({ status: "ready", info, loadedAt: Date.now() }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setState({ status: "error", message: loadErrorMessage(error) });
      });
    return () => controller.abort();
  }, [bookingId, id, attempt]);

  // Before the call opens, check again when it does.
  const info = state.status === "ready" ? state.info : null;
  const loadedAt = state.status === "ready" ? state.loadedAt : 0;
  useEffect(() => {
    if (!info || info.open) return;
    const opensIn = new Date(info.opensAt).getTime() - loadedAt;
    if (opensIn <= 0) return;
    const timer = setTimeout(reload, Math.min(opensIn + 1_000, 60_000));
    return () => clearTimeout(timer);
  }, [info, loadedAt, reload]);

  if (state.status === "loading") {
    return (
      <Shell>
        <p className="text-muted flex items-center gap-2 text-sm">
          <Spinner /> Cargando la llamada…
        </p>
      </Shell>
    );
  }

  if (state.status === "error") {
    return (
      <Shell>
        <Alert tone="error">{state.message}</Alert>
        <BackLink />
      </Shell>
    );
  }

  const { info: call } = state;

  if (!call.open) {
    const over = state.loadedAt >= new Date(call.closesAt).getTime();
    return (
      <Shell title={call.offeringTitle} subtitle={`Con ${call.peerName}`}>
        <Alert tone="info">
          {over
            ? "Esta llamada ya terminó."
            : `La llamada se abre el ${dateTimeFormat.format(new Date(call.opensAt))}, 15 minutos antes de la sesión. Esta página se actualiza sola.`}
        </Alert>
        <BackLink />
      </Shell>
    );
  }

  return <CallSession info={call} onRetry={reload} />;
}

/**
 * Leaving unmounts the call, which turns the camera and microphone off;
 * entering again starts from the lobby with fresh devices.
 */
function CallSession({
  info,
  onRetry,
}: {
  info: CallInfo;
  onRetry: () => void;
}) {
  const [finished, setFinished] = useState<Finish | null>(null);
  const [round, setRound] = useState(0);

  if (!finished) {
    // Without a video server, 1:1 calls go browser to browser (ADR-028).
    return info.room ? (
      <RoomCall key={round} info={info} onFinished={setFinished} />
    ) : (
      <PeerCall key={round} info={info} onFinished={setFinished} />
    );
  }

  return (
    <Shell title={info.offeringTitle} subtitle={`Con ${info.peerName}`}>
      <CallFinished
        info={info}
        reason={finished}
        onRetry={() => {
          setRound((n) => n + 1);
          setFinished(null);
          onRetry();
        }}
        onRejoin={() => {
          setRound((n) => n + 1);
          setFinished(null);
        }}
      />
    </Shell>
  );
}

function PeerCall({
  info,
  onFinished,
}: {
  info: CallInfo;
  onFinished: (reason: Finish) => void;
}) {
  const media = useLocalMedia();
  const call = useCall(info, media.stream);
  const slow = useSlowConnect(call.phase);
  const [chatOpen, setChatOpen] = useState(false);
  // Peer messages already seen; the rest count as unread while closed.
  const [seenCount, setSeenCount] = useState(0);
  const peerCount = call.messages.filter((m) => m.from === "peer").length;
  const unread = chatOpen ? 0 : peerCount - seenCount;
  // The call keeps running underneath the dialog.
  const report = usePeerReport(info);
  const toggleChat = () => {
    setSeenCount(peerCount);
    setChatOpen((open) => !open);
  };

  useEffect(() => {
    if (
      call.phase === "ended" ||
      call.phase === "replaced" ||
      call.phase === "closed"
    ) {
      onFinished(call.phase);
    }
  }, [call.phase, onFinished]);

  if (call.phase === "idle") {
    return <CallLobby info={info} media={media} onJoin={call.join} />;
  }

  if (
    call.phase === "ended" ||
    call.phase === "replaced" ||
    call.phase === "closed"
  ) {
    return null;
  }

  const status = statusText(call.phase, info.peerName);
  const canShare =
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function";

  return (
    <div className="bg-ink flex h-dvh flex-col text-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
        <div className="min-w-0">
          <p className="truncate font-semibold">{info.offeringTitle}</p>
          <p className="truncate text-white/70">
            Con {info.peerName} · hasta las{" "}
            {timeFormat.format(new Date(info.endsAt))}
          </p>
        </div>
        {call.sharingScreen ? (
          <span className="bg-brand-600 shrink-0 rounded-full px-3 py-1 text-xs font-semibold">
            Compartiendo pantalla
          </span>
        ) : null}
      </div>

      <div className="relative flex min-h-0 flex-1 gap-3 px-4">
        <div className="relative h-full min-w-0 flex-1 overflow-hidden rounded-2xl bg-black">
          <VideoTile stream={call.remoteStream} fit="contain" />
          {status ? (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="space-y-3">
                <p className="flex items-center justify-center gap-2 text-base">
                  {call.phase !== "waiting" ? <Spinner /> : null}
                  {status}
                </p>
                {slow ? (
                  <p className="mx-auto max-w-sm text-sm text-white/70">
                    No logramos conectar. Puede ser la red (datos móviles o una
                    red de trabajo). Prueba con otra red o recarga la página.
                  </p>
                ) : null}
                {slow && info.meetingUrl ? (
                  <Fallback url={info.meetingUrl} dark />
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="absolute right-3 bottom-3 aspect-video w-32 overflow-hidden rounded-xl border border-white/20 bg-black shadow-lg sm:w-48">
            <VideoTile
              stream={media.stream}
              muted
              mirrored
              hidden={!media.cameraOn}
            />
            {!media.cameraOn ? (
              <p className="absolute inset-0 grid place-items-center text-xs text-white/70">
                Tu cámara está apagada
              </p>
            ) : null}
          </div>
        </div>
        {chatOpen ? (
          <CallChat
            messages={call.messages}
            ready={call.chatReady}
            peerName={info.peerName}
            onSend={call.sendChat}
            onClose={toggleChat}
            className="absolute inset-x-4 top-1/4 bottom-0 z-10 md:static md:w-80 md:shrink-0"
          />
        ) : null}
      </div>

      <p className="px-4 text-center text-xs text-white/80" role="note">
        Si algo te incomoda, puedes salir de la llamada y avisarnos.
      </p>
      {report.error ? (
        <p role="alert" className="px-4 pt-1 text-center text-xs text-white">
          {report.error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-3">
        <MediaToggles media={media} />
        {canShare ? (
          <ControlButton
            pressed={call.sharingScreen}
            label={
              call.sharingScreen ? "Dejar de compartir" : "Compartir pantalla"
            }
            onClick={() =>
              call.sharingScreen
                ? call.stopScreenShare()
                : void call.startScreenShare().catch(() => undefined)
            }
          >
            <ScreenIcon />
          </ControlButton>
        ) : null}
        <ChatButton open={chatOpen} unread={unread} onClick={toggleChat} />
        <button
          type="button"
          onClick={() => void report.open()}
          disabled={report.loading}
          className="min-h-11 rounded-full bg-white/15 px-5 py-3 text-sm font-semibold transition hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-60"
        >
          Reportar
        </button>
        <HangUpButton label="Colgar" onClick={call.leave} />
      </div>
      {report.peer ? (
        <ReportDialog
          person={report.peer}
          bookingId={info.bookingId ?? undefined}
          onClose={report.close}
        />
      ) : null}
    </div>
  );
}

function useSlowConnect(phase: CallPhase): boolean {
  const [slow, setSlow] = useState(false);
  const trying = phase === "connecting" || phase === "reconnecting";
  useEffect(() => {
    if (!trying) return;
    const timer = setTimeout(() => setSlow(true), SLOW_CONNECT_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [trying]);
  return trying && slow;
}

function statusText(phase: CallPhase, peerName: string): string | null {
  switch (phase) {
    case "joining":
      return "Entrando…";
    case "waiting":
      return `Esperando a ${peerName}…`;
    case "connecting":
      return `Conectando con ${peerName}…`;
    case "reconnecting":
      return "Reconectando…";
    default:
      return null;
  }
}

function loadErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    switch (error.code) {
      case "BOOKING_NOT_FOUND":
      case "BOOKING_FORBIDDEN":
        return "No encontramos esta llamada o no participas en ella.";
      case "GROUP_SESSION_NOT_FOUND":
        return "No encontramos esta reunión.";
      case "GROUP_SESSIONS_DISABLED":
        return "Las reuniones en grupo no están disponibles por ahora.";
      case "CALL_UNAVAILABLE":
        return "Esta reserva no tiene llamada: aún no está confirmada o fue cancelada.";
      case "NETWORK_ERROR":
        return "No se pudo conectar con el servidor. Revisa tu conexión.";
    }
  }
  return "No pudimos cargar la llamada. Inténtalo de nuevo.";
}
