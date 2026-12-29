import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { DashboardView } from "./dashboard-view";

const mocks = vi.hoisted(() => ({
  role: "mentee" as "mentee" | "mentor",
  refresh: vi.fn(),
  listBookings: vi.fn(),
  getProfile: vi.fn(),
  submitMentorProfile: vi.fn(),
  getOnboarding: vi.fn(),
  listOfferings: vi.fn(),
  getAvailability: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => {
  const users = {
    mentee: {
      id: "u1",
      email: "test@example.com",
      role: "mentee",
      status: "active",
      firstName: "Ana",
      lastName: null,
    },
    mentor: {
      id: "u2",
      email: "test2@example.com",
      role: "mentor",
      status: "active",
      firstName: "Ana",
      lastName: null,
    },
  };

  return {
    // Stable references, like the real provider: a new user object per render
    // would re-run the data effects.
    useAuth: () => ({ user: users[mocks.role], refresh: mocks.refresh }),
  };
});

vi.mock("@/components/onboarding/onboarding-card", () => ({
  OnboardingCard: () => <div>Tus intereses</div>,
}));

vi.mock("@/components/dashboard/recommendations-section", () => ({
  RecommendationsSection: () => <div>Recomendaciones</div>,
}));

vi.mock("@/lib/api/bookings", () => ({
  listBookings: mocks.listBookings,
}));

vi.mock("@/lib/api/onboarding", () => ({
  getOnboarding: mocks.getOnboarding,
}));

vi.mock("@/lib/api/profiles", () => ({
  getProfile: mocks.getProfile,
  submitMentorProfile: mocks.submitMentorProfile,
}));

vi.mock("@/lib/api/scheduling", () => ({
  listOfferings: mocks.listOfferings,
  getAvailability: mocks.getAvailability,
}));

const NOW = new Date("2026-12-02T15:00:00Z").getTime();

function booking(startsInMinutes: number) {
  const starts = new Date(NOW + startsInMinutes * 60_000);
  const ends = new Date(starts.getTime() + 45 * 60_000);

  return {
    id: "b1",
    status: "confirmed",
    session: { startsAt: starts.toISOString(), endsAt: ends.toISOString() },
    offering: { title: "Mentoría de ingeniería" },
    mentor: { firstName: "Lucía", lastName: "Rojas", timezone: "America/Lima" },
    mentee: { firstName: "Ana", lastName: null, timezone: "America/Lima" },
  };
}

function mentorProfile(overrides: Record<string, unknown> = {}) {
  return {
    role: "mentor",
    profile: {
      headline: "Ingeniera de software",
      bio: "Más de diez años en el sector.",
      status: "draft",
      rejectionReason: null,
      areas: [{ id: "a1", name: "Ingeniería", parentId: null }],
      languages: [{ code: "es", name: "Español" }],
      ...overrides,
    },
  };
}

describe("DashboardView", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    mocks.role = "mentee";
    mocks.listBookings.mockResolvedValue({ items: [], nextCursor: null });
    mocks.getProfile.mockResolvedValue(mentorProfile());
    mocks.getOnboarding.mockResolvedValue({
      completion: { complete: true, missing: [] },
    });
    mocks.listOfferings.mockResolvedValue({ items: [] });
    mocks.getAvailability.mockResolvedValue({ timezone: "UTC", rules: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("no longer shows the account summary or the 'Lo que viene' block", async () => {
    render(<DashboardView />);

    await screen.findByText("Recomendaciones");
    expect(screen.queryByText("Tu cuenta")).not.toBeInTheDocument();
    expect(screen.queryByText("Lo que viene")).not.toBeInTheDocument();
  });

  it("shows recommendations when the mentee has no upcoming session", async () => {
    render(<DashboardView />);

    expect(await screen.findByText("Recomendaciones")).toBeInTheDocument();
    expect(screen.queryByText("Tu próxima sesión")).not.toBeInTheDocument();
  });

  it("shows the next session with the call button when the call is open", async () => {
    mocks.listBookings.mockResolvedValue({
      items: [booking(10)],
      nextCursor: null,
    });

    render(<DashboardView />);

    expect(await screen.findByText("Tu próxima sesión")).toBeInTheDocument();
    expect(screen.getByText(/Lucía Rojas/)).toBeInTheDocument();
    expect(screen.getByText("Empieza en 10 min")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Entrar a la llamada" }),
    ).toHaveAttribute("href", "/call/b1");
    expect(screen.queryByText("Recomendaciones")).not.toBeInTheDocument();
  });

  it("hides the call button until the call window opens", async () => {
    mocks.listBookings.mockResolvedValue({
      items: [booking(180)],
      nextCursor: null,
    });

    render(<DashboardView />);

    expect(await screen.findByText("Empieza en 3 h")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Entrar a la llamada" }),
    ).not.toBeInTheDocument();
  });

  it("falls back to recommendations with an error when bookings fail", async () => {
    mocks.listBookings.mockRejectedValue(new Error("boom"));

    render(<DashboardView />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Recomendaciones")).toBeInTheDocument();
  });

  it("shows a draft mentor the checklist with pending steps", async () => {
    mocks.role = "mentor";

    render(<DashboardView />);

    expect(
      await screen.findByText("Prepara tu perfil de mentora"),
    ).toBeInTheDocument();
    expect(screen.getByText("Borrador")).toBeInTheDocument();
    expect(screen.getByText("Responde el cuestionario").textContent).toContain(
      "(hecho)",
    );
    expect(screen.getByText("Crea una oferta activa").textContent).toContain(
      "(pendiente)",
    );
    expect(screen.queryByText(/por responder/)).not.toBeInTheDocument();
  });

  it("uses the server completion for the profile step", async () => {
    mocks.role = "mentor";
    mocks.getProfile.mockResolvedValue(mentorProfile({ status: "rejected" }));
    mocks.getOnboarding.mockResolvedValue({
      completion: { complete: false, missing: ["goals"] },
    });

    render(<DashboardView />);

    const step = await screen.findByText("Responde el cuestionario");
    expect(step.textContent).toContain("(pendiente)");
  });

  it("finds the next session beyond the first page of bookings", async () => {
    mocks.listBookings
      .mockResolvedValueOnce({ items: [booking(600)], nextCursor: "c1" })
      .mockResolvedValueOnce({
        items: [{ ...booking(10), id: "b2" }],
        nextCursor: null,
      });

    render(<DashboardView />);

    expect(
      await screen.findByRole("link", { name: "Entrar a la llamada" }),
    ).toHaveAttribute("href", "/call/b2");
    expect(mocks.listBookings).toHaveBeenCalledTimes(2);
  });

  it("counts pending requests across pages and flags a capped total", async () => {
    mocks.role = "mentor";
    mocks.listBookings.mockResolvedValue({
      items: Array.from({ length: 50 }, (_, i) => ({ id: `r${i}` })),
      nextCursor: "more",
    });

    render(<DashboardView />);

    expect(
      await screen.findByText(/200 o más solicitudes por responder/),
    ).toBeInTheDocument();
  });

  it("shows the rejection reason and pending requests", async () => {
    mocks.role = "mentor";
    mocks.getProfile.mockResolvedValue(
      mentorProfile({
        status: "rejected",
        rejectionReason: "Falta una foto clara",
      }),
    );
    mocks.listBookings.mockResolvedValue({
      items: [{ id: "r1" }, { id: "r2" }],
      nextCursor: null,
    });

    render(<DashboardView />);

    expect(await screen.findByText(/Falta una foto clara/)).toBeInTheDocument();
    expect(screen.getByText("Requiere cambios")).toBeInTheDocument();
    expect(screen.getByText(/2 solicitudes por responder/)).toBeInTheDocument();
  });

  it("shows an approved, fully set up mentor as ready", async () => {
    mocks.role = "mentor";
    mocks.getProfile.mockResolvedValue(mentorProfile({ status: "approved" }));
    mocks.listOfferings.mockResolvedValue({
      items: [{ id: "o1", active: true, archivedAt: null }],
    });
    mocks.getAvailability.mockResolvedValue({
      timezone: "UTC",
      rules: [{ id: "r1" }],
    });

    render(<DashboardView />);

    expect(await screen.findByText("Tu perfil está listo")).toBeInTheDocument();
    expect(screen.getByText("Aprobado")).toBeInTheDocument();
    expect(screen.queryByText(/\(pendiente\)/)).not.toBeInTheDocument();
  });

  it("shows the checklist to a new mentor without a profile yet", async () => {
    mocks.role = "mentor";
    const notFound = new ApiError(
      404,
      "MENTOR_PROFILE_NOT_FOUND",
      "Mentor profile not found",
    );
    mocks.getProfile.mockRejectedValue(notFound);
    mocks.listOfferings.mockRejectedValue(notFound);
    mocks.getAvailability.mockRejectedValue(notFound);
    mocks.getOnboarding.mockResolvedValue({
      completion: { complete: false, missing: ["goals"] },
    });

    render(<DashboardView />);

    const step = await screen.findByText("Responde el cuestionario");
    expect(step.textContent).toContain("(pendiente)");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends a new mentor to the questionnaire and locks later steps", async () => {
    mocks.role = "mentor";
    mocks.getProfile.mockResolvedValue({ role: "mentor", profile: null });
    mocks.getOnboarding.mockResolvedValue({
      completion: { complete: false, missing: ["city"] },
    });

    render(<DashboardView />);

    expect(
      await screen.findByRole("link", { name: "Responder" }),
    ).toHaveAttribute("href", "/onboarding");
    expect(screen.queryByText("Tus intereses")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Enviar a revisión" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Crear oferta" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByText("Se abre cuando aprobemos tu perfil"),
    ).toHaveLength(2);
  });

  it("submits the profile for review from the checklist", async () => {
    mocks.role = "mentor";
    mocks.submitMentorProfile.mockResolvedValue(
      mentorProfile({ status: "pending_review" }),
    );

    render(<DashboardView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Enviar a revisión" }),
    );

    expect(await screen.findByText("En revisión")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Enviar a revisión" }),
    ).not.toBeInTheDocument();
  });

  it("shows an error with retry when the checklist cannot load", async () => {
    mocks.role = "mentor";
    mocks.getProfile.mockRejectedValue(new Error("boom"));

    render(<DashboardView />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeVisible();
  });
});
