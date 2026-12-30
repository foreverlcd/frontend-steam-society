import { afterEach, describe, expect, it, vi } from "vitest";
import { candidateType, checkNetwork } from "./network-check";

function stubPeer(candidates: string[]) {
  const close = vi.fn();
  class FakePeer {
    onicecandidate:
      ((event: { candidate: { candidate: string } | null }) => void) | null =
      null;
    close = close;
    createDataChannel() {}
    createOffer() {
      return Promise.resolve({});
    }
    setLocalDescription() {
      for (const candidate of candidates) {
        this.onicecandidate?.({ candidate: { candidate } });
      }
      this.onicecandidate?.({ candidate: null });
      return Promise.resolve();
    }
  }
  vi.stubGlobal("RTCPeerConnection", FakePeer);
  return close;
}

const HOST = "candidate:1 1 udp 1 192.168.1.2 5000 typ host";
const SRFLX = "candidate:2 1 udp 1 203.0.113.5 5000 typ srflx raddr 0.0.0.0";
const RELAY = "candidate:3 1 udp 1 203.0.113.9 5000 typ relay raddr 0.0.0.0";

describe("checkNetwork", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads the candidate type", () => {
    expect(candidateType(SRFLX)).toBe("srflx");
    expect(candidateType("")).toBeNull();
  });

  it.each([
    [[HOST], "blocked"],
    [[HOST, SRFLX], "direct"],
    [[HOST, SRFLX, RELAY], "relay"],
  ])("classifies %j as %s and closes the connection", async (list, result) => {
    const close = stubPeer(list);

    await expect(checkNetwork([], new AbortController().signal)).resolves.toBe(
      result,
    );
    expect(close).toHaveBeenCalledOnce();
  });
});
