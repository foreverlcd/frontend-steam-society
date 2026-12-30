/**
 * - `relay`: a TURN server answered, so the call works on strict networks.
 * - `direct`: only a public address was found; most, not all, networks connect.
 * - `blocked`: nothing outside the local network answered.
 */
export type NetworkResult = "relay" | "direct" | "blocked";

export function candidateType(candidate: string): string | null {
  return / typ (\w+)/.exec(candidate)?.[1] ?? null;
}

/** Gathers ICE candidates, without calling anyone, to see what the network allows. */
export function checkNetwork(
  iceServers: RTCIceServer[],
  signal: AbortSignal,
  timeoutMs = 6_000,
): Promise<NetworkResult> {
  return new Promise((resolve, reject) => {
    const pc = new RTCPeerConnection({ iceServers });
    let best: NetworkResult = "blocked";

    const cleanUp = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      pc.onicecandidate = null;
      pc.close();
    };
    const finish = () => {
      cleanUp();
      resolve(best);
    };
    const timer = setTimeout(finish, timeoutMs);
    signal.addEventListener("abort", finish);

    pc.onicecandidate = ({ candidate }) => {
      if (!candidate) {
        finish();
        return;
      }

      const type = candidateType(candidate.candidate);

      if (type === "relay") {
        best = "relay";
        finish();
      } else if (type === "srflx") {
        best = "direct";
      }
    };

    pc.createDataChannel("check");
    pc.createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .catch((error: unknown) => {
        cleanUp();
        reject(error instanceof Error ? error : new Error("ICE check failed"));
      });
  });
}
