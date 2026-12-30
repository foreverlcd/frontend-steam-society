import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BookingsView } from "./bookings-view";

const mocks = vi.hoisted(() => ({
  role: "mentee" as "mentee" | "mentor",
  refresh: vi.fn(),
  listBookings: vi.fn(),
  getPaymentsConfig: vi.fn(),
  startCheckout: vi.fn(),
  declineBooking: vi.fn(),
  cancelBooking: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: { role: mocks.role },
    refresh: mocks.refresh,
  }),
}));

vi.mock("@/lib/api/bookings", () => ({
  acceptBooking: vi.fn(),
  cancelBooking: mocks.cancelBooking,
  completeBooking: vi.fn(),
  declineBooking: mocks.declineBooking,
  noShowBooking: vi.fn(),
  listBookings: mocks.listBookings,
}));

vi.mock("@/lib/api/payments", () => ({
  getPaymentsConfig: mocks.getPaymentsConfig,
  startCheckout: mocks.startCheckout,
}));

const request = {
  id: "b1",
  status: "requested",
  message: null,
  expiresAt: "2030-01-03T15:00:00.000Z",
  cancelReason: null,
  noShowParty: null,
  paymentRequired: false,
  priceMinor: 0,
  currency: "PEN",
  session: {
    startsAt: "2030-01-05T15:00:00.000Z",
    endsAt: "2030-01-05T15:30:00.000Z",
    meetingUrl: null,
  },
  offering: {
    title: "Charla",
    durationMinutes: 30,
    isFree: true,
  },
  mentor: { id: "m1", firstName: "Ana", lastName: null },
  mentee: { id: "u1", firstName: null, lastName: null },
};

const emptyPage = { items: [], nextCursor: null };

describe("BookingsView", () => {
  beforeEach(() => {
    mocks.role = "mentee";
    mocks.listBookings.mockResolvedValue(emptyPage);
    mocks.getPaymentsConfig.mockResolvedValue({
      enabled: false,
      provider: "disabled",
    });
  });

  it("shows the mentee empty state with a link to explore mentors", async () => {
    render(<BookingsView />);

    expect(
      await screen.findByText(/Aún no tienes sesiones\./),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Buscar mentora" }),
    ).toHaveAttribute("href", "/mentors");
  });

  it("tells a mentor there is nothing to answer", async () => {
    mocks.role = "mentor";
    render(<BookingsView />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Por responder" }),
    );
    expect(
      await screen.findByText(/No tienes solicitudes por responder/),
    ).toBeInTheDocument();
  });

  it("opens on the requests a mentor must answer and confirms a refusal", async () => {
    mocks.role = "mentor";
    mocks.listBookings.mockResolvedValue({
      items: [request],
      nextCursor: null,
    });
    mocks.declineBooking.mockResolvedValue({ ...request, status: "declined" });
    render(<BookingsView />);

    expect(
      await screen.findByRole("button", { name: "Por responder (1)" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "No puedo" }));
    expect(mocks.declineBooking).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/explicarle por qué/), {
      target: { value: "Estaré de viaje" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Avisar que no puedo" }),
    );

    expect(
      await screen.findByText(/Le avisamos por correo a .* con tu explicación/),
    ).toBeInTheDocument();
    expect(mocks.declineBooking).toHaveBeenCalledWith("b1", "Estaré de viaje");
  });

  it("leaving a group promises no e-mail to the mentor", async () => {
    const seat = {
      ...request,
      status: "confirmed",
      offering: { ...request.offering, type: "group" },
    };
    mocks.listBookings.mockResolvedValue({ items: [seat], nextCursor: null });
    mocks.cancelBooking.mockResolvedValue({ ...seat, status: "cancelled" });
    render(<BookingsView />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Dejar mi lugar" }),
    );
    expect(screen.queryByText(/avisaremos/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sí, dejar mi lugar" }));
    expect(
      await screen.findByText("Listo, dejaste tu lugar."),
    ).toBeInTheDocument();
  });

  it("only offers what fits the moment of the session", async () => {
    mocks.role = "mentor";
    mocks.listBookings.mockResolvedValue({
      items: [{ ...request, status: "confirmed" }],
      nextCursor: null,
    });
    render(<BookingsView />);

    expect(await screen.findByText(/15 minutos\s+antes/)).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Entrar a la videollamada" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "No vino" }),
    ).not.toBeInTheDocument();
  });

  it("shows plain-Spanish status and the timeline for a request", async () => {
    mocks.listBookings.mockResolvedValue({
      items: [request],
      nextCursor: null,
    });
    render(<BookingsView />);

    expect(
      (await screen.findAllByText("Solicitud enviada")).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText("requested")).not.toBeInTheDocument();
    expect(screen.getByRole("listitem", { current: "step" })).toHaveTextContent(
      /La mentora responde/,
    );
  });
});
