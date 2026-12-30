"use client";

import { useEffect, useRef, useState } from "react";
import { checkNetwork, type NetworkResult } from "@/lib/call/network-check";
import { cn } from "@/lib/cn";

/** RMS above this counts as "we heard you", clear of usual background noise. */
const HEARD_LEVEL = 0.04;

type NetworkState = "checking" | "unknown" | NetworkResult;

const NETWORK_TEXT: Record<NetworkState, string> = {
  checking: "Probando tu red…",
  unknown: "No pudimos probar tu red. Igual puedes entrar.",
  relay: "Tu red está lista para la llamada.",
  direct:
    "Tu red tiene conexión. Si la llamada no conecta, prueba con otra red.",
  blocked:
    "Tu red parece bloquear las videollamadas. Prueba con otra red o con datos móviles.",
};

export function PreCallCheck({
  stream,
  micOn,
  iceServers,
}: {
  stream: MediaStream | null;
  micOn: boolean;
  /** Null when the call uses a video server: there is no network to guess. */
  iceServers: RTCIceServer[] | null;
}) {
  const hasMic = (stream?.getAudioTracks().length ?? 0) > 0;

  if (!iceServers && !hasMic) return null;

  return (
    <section
      aria-label="Prueba antes de entrar"
      className="border-line space-y-3 rounded-2xl border bg-white p-4 text-sm"
    >
      {stream && hasMic ? <MicMeter stream={stream} micOn={micOn} /> : null}
      {iceServers ? <NetworkStatus iceServers={iceServers} /> : null}
    </section>
  );
}

function NetworkStatus({ iceServers }: { iceServers: RTCIceServer[] }) {
  const network = useNetworkCheck(iceServers);

  return (
    <p role="status" className="text-ink flex items-start gap-2">
      <span
        aria-hidden="true"
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          network === "relay"
            ? "bg-success-700"
            : network === "direct"
              ? "bg-brand-500"
              : network === "blocked"
                ? "bg-danger-600"
                : "bg-line",
        )}
      />
      {NETWORK_TEXT[network]}
    </p>
  );
}

function MicMeter({ stream, micOn }: { stream: MediaStream; micOn: boolean }) {
  const barRef = useRef<HTMLDivElement>(null);
  const [heard, setHeard] = useState(false);

  useEffect(() => {
    if (typeof AudioContext === "undefined") return;

    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    // Browsers may start the context paused until the page is touched.
    const resume = () => void context.resume().catch(() => undefined);
    resume();
    document.addEventListener("pointerdown", resume);
    document.addEventListener("keydown", resume);

    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const level = Math.sqrt(
        samples.reduce((sum, value) => sum + value * value, 0) / samples.length,
      );
      if (barRef.current) {
        barRef.current.style.width = `${Math.min(100, level * 400)}%`;
      }
      if (level > HEARD_LEVEL) setHeard(true);
    }, 100);

    return () => {
      clearInterval(timer);
      document.removeEventListener("pointerdown", resume);
      document.removeEventListener("keydown", resume);
      source.disconnect();
      void context.close().catch(() => undefined);
    };
  }, [stream]);

  return (
    <div>
      <p className="text-ink">
        {!micOn
          ? "Tu micrófono está silenciado."
          : heard
            ? "Te escuchamos bien."
            : "Di algo para probar tu micrófono."}
      </p>
      <div
        aria-hidden="true"
        className="bg-canvas mt-2 h-2 overflow-hidden rounded-full"
      >
        <div
          ref={barRef}
          className="bg-brand-600 h-full w-0 rounded-full transition-[width] duration-100"
        />
      </div>
    </div>
  );
}

function useNetworkCheck(iceServers: RTCIceServer[]): NetworkState {
  const [state, setState] = useState<NetworkState>("checking");

  useEffect(() => {
    const controller = new AbortController();
    // Async so a browser without WebRTC lands in the same catch.
    const run = async () => checkNetwork(iceServers, controller.signal);

    run()
      .then((result) => {
        if (!controller.signal.aborted) setState(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("unknown");
      });

    return () => controller.abort();
  }, [iceServers]);

  return state;
}

export function CallRules() {
  return (
    <section className="bg-brand-50 rounded-2xl p-4">
      <h2 className="text-ink text-sm font-semibold">Antes de entrar</h2>
      <ul className="text-muted mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>No compartas tu teléfono, tu dirección ni tus redes.</li>
        <li>Ten a la mano las preguntas que quieres conversar.</li>
        <li>
          Si algo te incomoda, puedes colgar y usar «Reportar» en cualquier
          momento.
        </li>
      </ul>
    </section>
  );
}
