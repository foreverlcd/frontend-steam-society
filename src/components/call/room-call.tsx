"use client";

import type { Track } from "livekit-client";
import { MicOff, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CallChat } from "@/components/call/call-chat";
import type { Finish } from "@/components/call/call-finished";
import { CallLobby } from "@/components/call/call-lobby";
import {
  ChatButton,
  ControlButton,
  HangUpButton,
  MediaToggles,
  ScreenIcon,
} from "@/components/call/call-parts";
import { RoomPeople } from "@/components/call/room-people";
import { ReportDialog } from "@/components/safety/report-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { getCall, type CallInfo } from "@/lib/api/calls";
import { isUnauthorized } from "@/lib/api/errors";
import { getGroupCall } from "@/lib/api/group-sessions";
import { useAuth } from "@/lib/auth/auth-context";
import { useLocalMedia } from "@/lib/call/use-local-media";
import { usePeerReport } from "@/lib/call/use-peer-report";
import { useRoom, type RoomPerson } from "@/lib/call/use-room";
import { initials } from "@/lib/catalog/format";
import { cn } from "@/lib/cn";

const timeFormat = new Intl.DateTimeFormat("es-PE", {
  hour: "2-digit",
  minute: "2-digit",
});

/** Call through the video server: two people or a group (ADR-030). */
export function RoomCall({
  info,
  onFinished,
}: {
  info: CallInfo;
  onFinished: (reason: Finish) => void;
}) {
  const group = info.kind === "group";
  const media = useLocalMedia({ startOff: group && info.role === "mentee" });
  const { bookingId, sessionId } = info;
  const { refresh } = useAuth();
  const loadInfo = useCallback(async () => {
    try {
      return await (bookingId ? getCall(bookingId) : getGroupCall(sessionId));
    } catch (error) {
      if (isUnauthorized(error)) void refresh();
      throw error;
    }
  }, [bookingId, refresh, sessionId]);
  const room = useRoom(loadInfo, media);
  const report = usePeerReport(info);
  const [panel, setPanel] = useState<"chat" | "people" | null>(null);
  const [seenCount, setSeenCount] = useState(0);
  const received = room.messages.filter(({ from }) => from === "peer").length;
  const unread = panel === "chat" ? 0 : received - seenCount;

  const { phase } = room;
  useEffect(() => {
    if (
      phase === "ended" ||
      phase === "replaced" ||
      phase === "closed" ||
      phase === "lost"
    ) {
      onFinished(phase);
    }
  }, [phase, onFinished]);

  if (phase === "idle" || phase === "joining") {
    return (
      <CallLobby
        info={info}
        media={media}
        onJoin={() => void room.join()}
        joining={phase === "joining"}
        error={room.error}
      />
    );
  }

  if (phase !== "connected" && phase !== "reconnecting") return null;

  function toggle(next: "chat" | "people") {
    setSeenCount(received);
    setPanel((current) => (current === next ? null : next));
  }

  const me = room.people.find((person) => person.me);
  const sharing = Boolean(me?.screen);
  const canShare =
    (!group || info.role === "mentor") &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function";
  const panelClass =
    "absolute inset-x-4 top-1/4 bottom-0 z-10 md:static md:w-80 md:shrink-0";
  const notice =
    phase === "reconnecting"
      ? "Reconectando…"
      : room.mutedByHost
        ? "La mentora silenció los micrófonos. Enciende el tuyo cuando quieras hablar."
        : group && !room.people.some((person) => person.host)
          ? "La mentora todavía no está en la reunión."
          : null;

  return (
    <div className="bg-ink flex h-dvh flex-col text-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
        <div className="min-w-0">
          <p className="truncate font-semibold">{info.offeringTitle}</p>
          <p className="truncate text-white/70">
            {group ? "Reunión en grupo" : `Con ${info.peerName}`} · hasta las{" "}
            {timeFormat.format(new Date(info.endsAt))}
          </p>
        </div>
        {sharing ? (
          <span className="bg-brand-600 shrink-0 rounded-full px-3 py-1 text-xs font-semibold">
            Compartiendo pantalla
          </span>
        ) : null}
      </div>

      <p
        role="status"
        className={cn("px-4 text-center text-sm", notice && "pb-3")}
      >
        {notice}
      </p>

      {room.canPlay ? null : (
        <div className="pb-3 text-center">
          <Button type="button" onClick={room.startAudio}>
            Activar el sonido
          </Button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 gap-3 px-4">
        <Stage people={room.people} group={group} peerName={info.peerName} />
        {panel === "chat" ? (
          <CallChat
            messages={room.messages}
            ready={phase === "connected"}
            peerName={group ? "todas" : info.peerName}
            onSend={room.sendChat}
            onClose={() => toggle("chat")}
            className={panelClass}
          />
        ) : null}
        {panel === "people" ? (
          <RoomPeople
            info={info}
            people={room.people}
            onClose={() => toggle("people")}
            className={panelClass}
          />
        ) : null}
      </div>

      {room.people.flatMap((person) =>
        person.audio.map((track) => (
          <TrackAudio key={track.sid ?? person.id} track={track} />
        )),
      )}

      <p className="px-4 pt-2 text-center text-xs text-white/80" role="note">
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
            pressed={sharing}
            label={sharing ? "Dejar de compartir" : "Compartir pantalla"}
            onClick={() => void room.shareScreen(!sharing)}
          >
            <ScreenIcon />
          </ControlButton>
        ) : null}
        <ChatButton
          open={panel === "chat"}
          unread={unread}
          onClick={() => toggle("chat")}
        />
        <button
          type="button"
          onClick={() => (group ? toggle("people") : void report.open())}
          disabled={report.loading}
          aria-pressed={group ? panel === "people" : undefined}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-white/15 px-4 py-3 text-sm font-semibold transition hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-60"
        >
          {group ? (
            <>
              <Users aria-hidden="true" className="size-5" />
              <span className="sr-only sm:not-sr-only">Personas</span>
              {room.people.length}
            </>
          ) : (
            "Reportar"
          )}
        </button>
        <HangUpButton label={group ? "Salir" : "Colgar"} onClick={room.leave} />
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

function Stage({
  people,
  group,
  peerName,
}: {
  people: RoomPerson[];
  group: boolean;
  peerName: string;
}) {
  const presenter = people.find((person) => person.screen);

  if (presenter?.screen) {
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
          <TrackVideo track={presenter.screen} contain />
        </div>
        <ul className="flex shrink-0 gap-2 overflow-x-auto">
          {people.map((person) => (
            <li key={person.id} className="aspect-video w-36 shrink-0">
              <PersonTile person={person} small />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (!group) {
    const me = people.find((person) => person.me);
    const peer = people.find((person) => !person.me);
    return (
      <div className="relative min-w-0 flex-1">
        {peer ? (
          <PersonTile person={peer} contain />
        ) : (
          <p className="grid h-full place-items-center rounded-2xl bg-black p-6 text-center">
            <span className="flex items-center gap-2">
              <Spinner /> Esperando a {peerName}…
            </span>
          </p>
        )}
        {me ? (
          <div className="absolute right-3 bottom-3 aspect-video w-32 rounded-xl border border-white/20 shadow-lg sm:w-48">
            <PersonTile person={me} small />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <ul
      className={cn(
        "grid min-w-0 flex-1 auto-rows-[minmax(8rem,1fr)] gap-3 overflow-y-auto",
        people.length === 1
          ? "grid-cols-1"
          : people.length <= 4
            ? "grid-cols-1 min-[30rem]:grid-cols-2"
            : people.length <= 9
              ? "grid-cols-2 md:grid-cols-3"
              : "grid-cols-2 md:grid-cols-4",
      )}
    >
      {people.map((person) => (
        <li key={person.id} className="min-h-0">
          <PersonTile person={person} />
        </li>
      ))}
    </ul>
  );
}

function PersonTile({
  person,
  small = false,
  contain = false,
}: {
  person: RoomPerson;
  small?: boolean;
  contain?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative h-full overflow-hidden rounded-xl bg-white/10",
        person.speaking && "ring-accent-300 ring-2 ring-inset",
      )}
    >
      {person.camera ? (
        <TrackVideo
          track={person.camera}
          mirrored={person.me}
          contain={contain}
        />
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center"
        >
          <span
            className={cn(
              "bg-brand-600 grid place-items-center rounded-full font-semibold",
              small ? "size-10 text-sm" : "size-16 text-xl",
            )}
          >
            {initials(person.name)}
          </span>
        </span>
      )}
      <p className="absolute bottom-1.5 left-1.5 flex max-w-[calc(100%-0.75rem)] items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1 text-xs">
        {person.micOn ? null : (
          <MicOff
            aria-label="Micrófono apagado"
            className="size-3.5 shrink-0"
          />
        )}
        <span className="truncate">
          {person.me ? "Tú" : person.name}
          {person.host && !person.me && !small ? " · Mentora" : ""}
        </span>
      </p>
    </div>
  );
}

/** `attach` lets the SDK ask only for the size on screen. */
function TrackVideo({
  track,
  mirrored = false,
  contain = false,
}: {
  track: Track;
  mirrored?: boolean;
  contain?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={cn(
        "size-full",
        contain ? "object-contain" : "object-cover",
        mirrored && "-scale-x-100",
      )}
    />
  );
}

function TrackAudio({ track }: { track: Track }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);

  return <audio ref={ref} autoPlay />;
}
