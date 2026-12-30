"use client";

import type {
  LocalAudioTrack,
  LocalVideoTrack,
  Participant,
  Room,
  Track,
} from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CallInfo } from "@/lib/api/calls";
import { callErrorMessage } from "@/lib/call/call-error";
import type { LocalMedia } from "@/lib/call/use-local-media";
import {
  appendChat,
  CHAT_MAX_LENGTH,
  CHAT_RATE_PER_SECOND,
  parseChat,
  type ChatMessage,
} from "@/lib/call/use-call";

const CHAT_TOPIC = "chat";

export type RoomPhase =
  | "idle"
  | "joining"
  | "connected"
  | "reconnecting"
  /** The user hung up. */
  | "ended"
  /** The same account entered from another tab. */
  | "replaced"
  /** The room was closed or this person is no longer part of it. */
  | "closed"
  /** The connection dropped and could not be restored. */
  | "lost";

export interface RoomPerson {
  /** Signed by the API: the mentor's user id or, in a group, the seat. */
  id: string;
  name: string;
  host: boolean;
  me: boolean;
  micOn: boolean;
  speaking: boolean;
  camera: Track | null;
  screen: Track | null;
  audio: Track[];
}

/** A call on the video server, for two people or a whole group. */
export function useRoom(loadInfo: () => Promise<CallInfo>, media: LocalMedia) {
  const { stream, micOn, cameraOn, muteMic } = media;
  const [phase, setPhase] = useState<RoomPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<RoomPerson[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [canPlay, setCanPlay] = useState(true);
  const [mutedByHost, setMutedByHost] = useState(false);
  const roomRef = useRef<Room | null>(null);
  const micRef = useRef<LocalAudioTrack | null>(null);
  const cameraRef = useRef<LocalVideoTrack | null>(null);
  const wanted = useRef({ micOn, cameraOn });
  const attempt = useRef(0);

  // Before the tracks change, so their events see what the person chose.
  useEffect(() => {
    wanted.current = { micOn, cameraOn };
    void setMuted(micRef.current, !micOn);
    void setMuted(cameraRef.current, !cameraOn);
  }, [micOn, cameraOn]);

  const disconnect = useCallback(() => {
    attempt.current += 1;
    const room = roomRef.current;
    roomRef.current = null;
    micRef.current = null;
    cameraRef.current = null;
    // The page owns the camera and microphone: trying again needs them alive.
    void room?.disconnect(false).catch(() => undefined);
  }, []);

  const join = useCallback(async () => {
    const mine = ++attempt.current;
    const current = () => attempt.current === mine;
    setError(null);
    setPhase("joining");

    try {
      // A new pass each time: they are short lived.
      const [sdk, loaded] = await Promise.all([
        import("livekit-client"),
        loadInfo().then(
          (info) => ({ info }),
          (failure: unknown) => ({ failure }),
        ),
      ]);
      if (!current()) return;
      if ("failure" in loaded) {
        // Removed, cancelled, signed out...: not a connection problem.
        setPhase("idle");
        setError(callErrorMessage(loaded.failure));
        return;
      }
      const { info } = loaded;
      if (!info.room) {
        setPhase("closed");
        return;
      }

      const { DisconnectReason, RoomEvent, Track } = sdk;
      // Only what is on screen is downloaded, at the size it is shown.
      const room = new sdk.Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      const refresh = () => {
        if (current()) setPeople(snapshot(room, sdk));
      };
      for (const event of [
        RoomEvent.ParticipantConnected,
        RoomEvent.ParticipantDisconnected,
        RoomEvent.TrackSubscribed,
        RoomEvent.TrackUnsubscribed,
        RoomEvent.LocalTrackPublished,
        RoomEvent.LocalTrackUnpublished,
        RoomEvent.ActiveSpeakersChanged,
      ] as const) {
        room.on(event, refresh);
      }
      room.on(RoomEvent.TrackUnmuted, (publication, participant) => {
        if (
          current() &&
          participant.isLocal &&
          publication.source === Track.Source.Microphone
        ) {
          setMutedByHost(false);
        }
        refresh();
      });
      // Some phones play nothing until the person touches the page again.
      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        if (current()) setCanPlay(room.canPlaybackAudio);
      });
      room.on(RoomEvent.TrackMuted, (publication, participant) => {
        if (
          current() &&
          participant.isLocal &&
          publication.source === Track.Source.Microphone &&
          wanted.current.micOn
        ) {
          muteMic();
          setMutedByHost(true);
        }
        refresh();
      });
      room.on(RoomEvent.Reconnecting, () => {
        if (current()) setPhase("reconnecting");
      });
      room.on(RoomEvent.Reconnected, () => {
        if (current()) setPhase("connected");
        refresh();
      });

      const allowed = chatLimiter();
      room.on(RoomEvent.DataReceived, (payload, sender, _kind, topic) => {
        if (!current() || topic !== CHAT_TOPIC || !sender) return;
        if (!allowed(sender.identity)) return;
        const message = parseChat(new TextDecoder().decode(payload));
        if (!message) return;
        setMessages((list) =>
          appendChat(list, { ...message, author: nameOf(sender) }),
        );
      });
      room.on(RoomEvent.Disconnected, (reason) => {
        // While joining, the failed connect() below reports it.
        if (!current() || !entered) return;
        disconnect();
        setPhase(
          reason === DisconnectReason.DUPLICATE_IDENTITY
            ? "replaced"
            : reason === DisconnectReason.ROOM_DELETED ||
                reason === DisconnectReason.PARTICIPANT_REMOVED
              ? "closed"
              : "lost",
        );
      });

      let entered = false;
      await room.connect(info.room.url, info.room.token);
      if (!current()) {
        void room.disconnect(false);
        return;
      }
      entered = true;
      setPhase("connected");
      refresh();

      const microphone = stream?.getAudioTracks()[0];
      const camera = stream?.getVideoTracks()[0];
      // Muted before publishing: a closed microphone never sends a word.
      if (microphone) {
        const track = new sdk.LocalAudioTrack(microphone);
        await setMuted(track, !wanted.current.micOn);
        if (!current()) return;
        micRef.current = track;
        await room.localParticipant.publishTrack(track, {
          source: Track.Source.Microphone,
        });
        await setMuted(track, !wanted.current.micOn);
      }
      if (camera && current()) {
        const track = new sdk.LocalVideoTrack(camera);
        await setMuted(track, !wanted.current.cameraOn);
        if (!current()) return;
        cameraRef.current = track;
        await room.localParticipant.publishTrack(track, {
          source: Track.Source.Camera,
        });
        await setMuted(track, !wanted.current.cameraOn);
      }
      refresh();
    } catch {
      if (!current()) return;
      disconnect();
      setPhase("idle");
      setError(
        "No pudimos conectar con la sala. Revisa tu internet e inténtalo de nuevo.",
      );
    }
  }, [disconnect, loadInfo, muteMic, stream]);

  const leave = useCallback(() => {
    disconnect();
    setPhase("ended");
  }, [disconnect]);

  const sendChat = useCallback((input: string): boolean => {
    const text = input.trim().slice(0, CHAT_MAX_LENGTH);
    const room = roomRef.current;
    if (!text || !room) return false;
    void room.localParticipant
      .publishData(new TextEncoder().encode(JSON.stringify({ text })), {
        reliable: true,
        topic: CHAT_TOPIC,
      })
      .catch(() => undefined);
    setMessages((list) =>
      appendChat(list, {
        id: crypto.randomUUID(),
        from: "me",
        text,
        sentAt: Date.now(),
      }),
    );
    return true;
  }, []);

  const shareScreen = useCallback(async (on: boolean) => {
    // Closing the browser's picker rejects: nothing to report.
    await roomRef.current?.localParticipant
      .setScreenShareEnabled(on)
      .catch(() => undefined);
  }, []);

  const startAudio = useCallback(() => {
    void roomRef.current?.startAudio().catch(() => undefined);
  }, []);

  // Leaving the page leaves the call.
  useEffect(() => disconnect, [disconnect]);

  return {
    phase,
    error,
    people,
    messages,
    mutedByHost: mutedByHost && !micOn,
    canPlay,
    startAudio,
    join,
    leave,
    sendChat,
    shareScreen,
  };
}

async function setMuted(
  track: LocalAudioTrack | LocalVideoTrack | null,
  muted: boolean,
): Promise<void> {
  if (!track || track.isMuted === muted) return;
  await (muted ? track.mute() : track.unmute());
}

function nameOf(participant: Participant): string {
  return participant.name || "Participante";
}

function isHost(participant: Participant): boolean {
  try {
    const data = JSON.parse(participant.metadata || "{}") as { host?: unknown };
    return data.host === true;
  } catch {
    return false;
  }
}

function snapshot(
  room: Room,
  { Track }: typeof import("livekit-client"),
): RoomPerson[] {
  const live = (participant: Participant, source: Track.Source) => {
    const publication = participant.getTrackPublication(source);
    return publication?.track && !publication.isMuted
      ? publication.track
      : null;
  };
  return [room.localParticipant, ...room.remoteParticipants.values()]
    .map((participant) => ({
      id: participant.identity,
      name: nameOf(participant),
      host: isHost(participant),
      me: participant.isLocal,
      micOn: participant.isMicrophoneEnabled,
      speaking: participant.isSpeaking,
      camera: live(participant, Track.Source.Camera),
      screen: live(participant, Track.Source.ScreenShare),
      audio: participant.isLocal
        ? []
        : participant
            .getTrackPublications()
            .flatMap(({ track }) =>
              track && track.kind === Track.Kind.Audio ? [track] : [],
            ),
    }))
    .sort((a, b) => Number(b.host) - Number(a.host));
}

/** One person flooding the chat does not silence the others. */
function chatLimiter(): (identity: string) => boolean {
  const recent = new Map<string, number[]>();
  return (identity) => {
    const now = Date.now();
    const times = (recent.get(identity) ?? []).filter((at) => now - at < 1000);
    if (times.length >= CHAT_RATE_PER_SECOND) return false;
    recent.set(identity, [...times, now]);
    return true;
  };
}
