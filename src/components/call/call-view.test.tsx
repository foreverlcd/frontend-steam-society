import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { CallView } from "./call-view";

const mocks = vi.hoisted(() => ({
  getCall: vi.fn(),
  getBooking: vi.fn(),
  phase: "idle",
  join: vi.fn(),
}));

vi.mock("@/lib/api/bookings", () => ({ getBooking: mocks.getBooking }));
vi.mock("@/lib/call/use-call", () => ({
  useCall: () => ({
    phase: mocks.phase,
    messages: [],
    remoteStream: null,
    sharingScreen: false,
    chatReady: false,
    join: mocks.join,
    leave: vi.fn(),
    sendChat: vi.fn(),
    startScreenShare: vi.fn(),
    stopScreenShare: vi.fn(),
  }),
}));
vi.mock("@/components/safety/report-dialog", () => ({
  ReportDialog: ({
    person,
    bookingId,
  }: {
    person: { id: string; name: string };
    bookingId?: string;
  }) => (
    <div data-testid="report">{`${person.id}|${person.name}|${bookingId}`}</div>
  ),
}));

vi.mock("@/lib/api/calls", () => ({
  getCall: mocks.getCall,
  sendCallSignal: vi.fn(),
  openCallEvents: vi.fn(),
}));

const HOUR = 3_600_000;

function callInfo(overrides: Record<string, unknown> = {}) {
  const startsAt = Date.now() + 2 * HOUR;
  return {
    bookingId: "b1",
    sessionId: "s1",
    kind: "one_to_one",
    room: null,
    role: "mentee",
    offeringTitle: "Primeros pasos en robótica",
    peerName: "Lucía Rojas",
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(startsAt + HOUR).toISOString(),
    opensAt: new Date(startsAt - 15 * 60_000).toISOString(),
    closesAt: new Date(startsAt + HOUR + 30 * 60_000).toISOString(),
    open: false,
    meetingUrl: null,
    iceServers: [],
    ...overrides,
  };
}

describe("CallView", () => {
  beforeEach(() => {
    mocks.getCall.mockReset();
  });

  it("says when the call opens", async () => {
    mocks.getCall.mockResolvedValue(callInfo());

    render(<CallView bookingId="b1" />);

    expect(
      await screen.findByText(/La llamada se abre el/),
    ).toBeInTheDocument();
    expect(screen.getByText("Con Lucía Rojas")).toBeInTheDocument();
  });

  it("explains a booking without a call", async () => {
    mocks.getCall.mockRejectedValue(
      new ApiError(409, "CALL_UNAVAILABLE", "Only confirmed bookings"),
    );

    render(<CallView bookingId="b1" />);

    expect(
      await screen.findByText(/aún no está confirmada o fue cancelada/),
    ).toBeInTheDocument();
  });

  it("shows the lobby with the backup link when open", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn(() => new Promise(() => {})) },
    });
    mocks.getCall.mockResolvedValue(
      callInfo({ open: true, meetingUrl: "https://meet.example.com/x" }),
    );

    render(<CallView bookingId="b1" />);

    expect(
      await screen.findByRole("button", { name: "Unirme a la llamada" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /enlace alternativo/ }),
    ).toHaveAttribute("href", "https://meet.example.com/x");
    vi.unstubAllGlobals();
  });

  it("reports the other person of the booking from inside the call", async () => {
    mocks.phase = "connecting";
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn(() => new Promise(() => {})) },
    });
    mocks.getBooking.mockResolvedValue({
      mentor: { id: "mentor-1" },
      mentee: { id: "mentee-1" },
    });
    mocks.getCall.mockResolvedValue(callInfo({ open: true }));

    render(<CallView bookingId="b1" />);

    expect(
      await screen.findByText(/puedes salir de la llamada y avisarnos/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Colgar" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reportar" }));

    expect((await screen.findByTestId("report")).textContent).toBe(
      "mentor-1|Lucía Rojas|b1",
    );
    // The call is still on screen behind the dialog.
    expect(screen.getByRole("button", { name: "Colgar" })).toBeInTheDocument();
    mocks.phase = "idle";
    vi.unstubAllGlobals();
  });

  it("shows the rules and warns when the network check cannot run", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn(() => new Promise(() => {})) },
    });
    mocks.getCall.mockResolvedValue(callInfo({ open: true }));

    render(<CallView bookingId="b1" />);

    expect(await screen.findByText(/No compartas tu teléfono/)).toBeVisible();
    // jsdom has no WebRTC, like an unsupported browser.
    expect(
      await screen.findByText(/No pudimos probar tu red/),
    ).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it.each([
    ["mentee", true],
    ["mentor", false],
  ])("after leaving, a %s can report (rebook: %s)", async (role, rebook) => {
    mocks.phase = "ended";
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn(() => new Promise(() => {})) },
    });
    mocks.getBooking.mockResolvedValue({
      mentor: { id: "mentor-1" },
      mentee: { id: "mentee-1" },
    });
    mocks.getCall.mockResolvedValue(callInfo({ open: true, role }));

    render(<CallView bookingId="b1" />);

    expect(
      await screen.findByRole("button", { name: "Volver a entrar" }),
    ).toBeInTheDocument();
    if (rebook) {
      expect(
        await screen.findByRole("link", { name: "Reservar otra sesión" }),
      ).toHaveAttribute("href", "/mentors/mentor-1");
    } else {
      expect(
        screen.queryByRole("link", { name: "Reservar otra sesión" }),
      ).not.toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "Reportar" }));
    expect((await screen.findByTestId("report")).textContent).toContain(
      rebook ? "mentor-1" : "mentee-1",
    );
    mocks.phase = "idle";
    vi.unstubAllGlobals();
  });

  it.each([
    [1, true],
    [0, false],
  ])("with %i cameras, offers audio only: %s", async (cameras, offered) => {
    mocks.join.mockReset();
    const audio = { enabled: true, stop: vi.fn() };
    const video = { enabled: true, stop: vi.fn() };
    const videos = cameras ? [video] : [];
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue({
          getAudioTracks: () => [audio],
          getVideoTracks: () => videos,
          getTracks: () => [audio, ...videos],
        }),
      },
    });
    mocks.getCall.mockResolvedValue(callInfo({ open: true }));

    render(<CallView bookingId="b1" />);

    // The meter only shows once the devices are ready.
    await screen.findByText(/probar tu micrófono/);
    const button = screen.queryByRole("button", {
      name: "Entrar solo con audio",
    });
    expect(button !== null).toBe(offered);
    if (button) {
      fireEvent.click(button);
      expect(video.enabled).toBe(false);
      expect(audio.enabled).toBe(true);
      expect(mocks.join).toHaveBeenCalledOnce();
    }
    vi.unstubAllGlobals();
  });
});
