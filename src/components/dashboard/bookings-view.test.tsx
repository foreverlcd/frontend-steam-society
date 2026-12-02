import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BookingsView } from "./bookings-view";

const mocks = vi.hoisted(() => ({
  role: "mentee" as "mentee" | "mentor",
  refresh: vi.fn(),
  listBookings: vi.fn(),
  getPaymentsConfig: vi.fn(),
  startCheckout: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: { role: mocks.role },
    refresh: mocks.refresh,
  }),
}));

vi.mock("@/lib/api/bookings", () => ({
  acceptBooking: vi.fn(),
  cancelBooking: vi.fn(),
  completeBooking: vi.fn(),
  declineBooking: vi.fn(),
  noShowBooking: vi.fn(),
  listBookings: mocks.listBookings,
}));

vi.mock("@/lib/api/payments", () => ({
  getPaymentsConfig: mocks.getPaymentsConfig,
  startCheckout: mocks.startCheckout,
}));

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
      await screen.findByText("Aún no tienes reservas."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Explorar mentoras" }),
    ).toHaveAttribute("href", "/mentors");
  });

  it("shows the mentor empty state with a link to availability", async () => {
    mocks.role = "mentor";
    render(<BookingsView />);

    expect(
      await screen.findByText(/Aún no tienes solicitudes\./),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a disponibilidad" }),
    ).toHaveAttribute("href", "/dashboard/availability");
  });

  it("hides the 'Por pagar' filter when payments are disabled", async () => {
    render(<BookingsView />);

    expect(await screen.findByRole("button", { name: "Todas" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Por pagar" }),
    ).not.toBeInTheDocument();
  });

  it("shows the 'Por pagar' filter when payments are enabled", async () => {
    mocks.getPaymentsConfig.mockResolvedValue({
      enabled: true,
      provider: "fake",
    });
    render(<BookingsView />);

    expect(
      await screen.findByRole("button", { name: "Por pagar" }),
    ).toBeVisible();
  });

  it("shows plain-Spanish status and the timeline for a request", async () => {
    mocks.listBookings.mockResolvedValue({
      items: [
        {
          id: "b1",
          status: "requested",
          message: null,
          expiresAt: "2030-01-03T15:00:00.000Z",
          cancelReason: null,
          noShowParty: null,
          paymentRequired: false,
          priceMinor: 0,
          currency: "PEN",
          session: { startsAt: "2030-01-05T15:00:00.000Z", meetingUrl: null },
          offering: {
            title: "Charla",
            durationMinutes: 30,
            isFree: true,
          },
          mentor: { firstName: "Ana", lastName: null },
          mentee: { firstName: null, lastName: null },
        },
      ],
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
