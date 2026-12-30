import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { CallInfo } from "@/lib/api/calls";
import type { LocalMedia } from "@/lib/call/use-local-media";
import { useRoom } from "./use-room";

const sdk = vi.hoisted(() => {
  type Handler = (...args: unknown[]) => void;
  const log: string[] = [];
  class FakeRoom {
    static last: FakeRoom;
    static fail = false;
    handlers = new Map<string, Handler>();
    remoteParticipants = new Map();
    canPlaybackAudio = true;
    disconnect = vi.fn(async () => undefined);
    localParticipant = {
      isLocal: true,
      identity: "me",
      name: "Yo",
      getTrackPublication: () => undefined,
      getTrackPublications: () => [],
      publishTrack: vi.fn(async (track: { kind: string; isMuted: boolean }) => {
        log.push(`publish ${track.kind} ${track.isMuted ? "muted" : "live"}`);
      }),
      publishData: vi.fn(async () => undefined),
    };
    constructor() {
      FakeRoom.last = this;
    }
    on(event: string, handler: Handler) {
      this.handlers.set(event, handler);
      return this;
    }
    emit(event: string, ...args: unknown[]) {
      this.handlers.get(event)?.(...args);
    }
    async connect() {
      if (FakeRoom.fail) throw new Error("no network");
    }
  }
  class FakeTrack {
    isMuted = false;
    kind = "audio";
    async mute() {
      this.isMuted = true;
    }
    async unmute() {
      this.isMuted = false;
    }
  }
  return { log, FakeRoom, FakeTrack };
});

vi.mock("livekit-client", () => ({
  Room: sdk.FakeRoom,
  LocalAudioTrack: sdk.FakeTrack,
  LocalVideoTrack: class extends sdk.FakeTrack {
    kind = "video";
  },
  RoomEvent: new Proxy({}, { get: (_, name) => name }),
  DisconnectReason: {
    DUPLICATE_IDENTITY: 2,
    PARTICIPANT_REMOVED: 4,
    ROOM_DELETED: 5,
  },
  Track: {
    Source: { Microphone: "mic", Camera: "cam", ScreenShare: "screen" },
    Kind: { Audio: "audio" },
  },
}));

const info = { room: { url: "wss://x", token: "t" } } as CallInfo;

function media(overrides: Partial<LocalMedia> = {}): LocalMedia {
  return {
    stream: {
      getAudioTracks: () => [{}],
      getVideoTracks: () => [{}],
    } as unknown as MediaStream,
    micOn: true,
    cameraOn: true,
    muteMic: vi.fn(),
    ...overrides,
  } as LocalMedia;
}

async function enter(devices = media(), load = async () => info) {
  const hook = renderHook(
    (props: { devices: LocalMedia }) => useRoom(load, props.devices),
    { initialProps: { devices } },
  );
  await act(() => hook.result.current.join());
  return hook;
}

describe("useRoom", () => {
  beforeEach(() => {
    sdk.log.length = 0;
    sdk.FakeRoom.fail = false;
  });

  it("publishes what is off already muted", async () => {
    const { result } = await enter(media({ micOn: false, cameraOn: false }));
    expect(result.current.phase).toBe("connected");
    expect(sdk.log).toEqual(["publish audio muted", "publish video muted"]);
  });

  it.each([
    [2, "replaced"],
    [4, "closed"],
    [5, "closed"],
    [0, "lost"],
  ])("disconnect reason %i ends as %s", async (reason, phase) => {
    const { result } = await enter();
    act(() => sdk.FakeRoom.last.emit("Disconnected", reason));
    expect(result.current.phase).toBe(phase);
  });

  it("follows the mentor's mute until the person talks again", async () => {
    const devices = media();
    const { result, rerender } = await enter(devices);
    const mic = { source: "mic" };
    act(() => sdk.FakeRoom.last.emit("TrackMuted", mic, { isLocal: true }));
    expect(devices.muteMic).toHaveBeenCalledOnce();
    rerender({ devices: media({ micOn: false }) });
    expect(result.current.mutedByHost).toBe(true);

    rerender({ devices: media({ micOn: true }) });
    act(() => sdk.FakeRoom.last.emit("TrackUnmuted", mic, { isLocal: true }));
    rerender({ devices: media({ micOn: false }) });
    expect(result.current.mutedByHost).toBe(false);
  });

  it("limits how much one person can flood the chat", async () => {
    const { result } = await enter();
    const data = new TextEncoder().encode(JSON.stringify({ text: "hola" }));
    const send = (identity: string) =>
      sdk.FakeRoom.last.emit(
        "DataReceived",
        data,
        { identity, name: identity },
        0,
        "chat",
      );
    act(() => {
      for (let i = 0; i < 20; i += 1) send("ruidosa");
      send("otra");
    });
    const authors = result.current.messages.map(({ author }) => author);
    expect(authors.filter((name) => name === "ruidosa")).toHaveLength(5);
    expect(authors).toContain("otra");
  });

  it("tells a refused entry from a bad connection", async () => {
    const refused = await enter(media(), async () => {
      throw new ApiError(409, "CALL_UNAVAILABLE", "no seat");
    });
    expect(refused.result.current.phase).toBe("idle");
    expect(refused.result.current.error).toMatch(/fue cancelada/);

    sdk.FakeRoom.fail = true;
    const offline = await enter();
    expect(offline.result.current.error).toMatch(/Revisa tu internet/);
    // The camera and microphone stay alive to try again.
    await waitFor(() =>
      expect(sdk.FakeRoom.last.disconnect).toHaveBeenCalledWith(false),
    );
  });
});
