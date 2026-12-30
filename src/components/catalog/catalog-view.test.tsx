import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogView } from "./catalog-view";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  listMentors: vi.fn(),
  getRecommendations: vi.fn(),
  getOnboarding: vi.fn(),
  getPaymentsConfig: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: { id: "mentee-1", role: "mentee" },
    refresh: mocks.refresh,
  }),
}));

vi.mock("@/lib/api/catalog", () => ({
  listMentors: mocks.listMentors,
  getRecommendations: mocks.getRecommendations,
}));

vi.mock("@/lib/api/onboarding", () => ({
  getOnboarding: mocks.getOnboarding,
}));

vi.mock("@/lib/api/payments", () => ({
  getPaymentsConfig: mocks.getPaymentsConfig,
}));

const mentor = {
  userId: "mentor-1",
  firstName: "Daniela",
  lastName: "Ríos",
  headline: "Ingeniera de software",
  bio: "Bio larga que ya no se muestra en la tarjeta.",
  yearsExperience: 8,
  country: "PE",
  city: "Lima",
  areas: [
    { id: "a-tech", name: "Tecnología", parentId: null },
    { id: "a-ing", name: "Ingeniería", parentId: null },
    { id: "a-sub", name: "Robótica", parentId: "a-ing" },
  ],
  languages: [{ code: "es", name: "Español" }],
  offerings: [
    {
      id: "offering-1",
      title: "Mentoría de carrera",
      description: null,
      type: "one_to_one" as const,
      durationMinutes: 45,
      capacity: 1,
      isFree: false,
      priceMinor: 5000,
      currency: "PEN",
    },
  ],
};

describe("CatalogView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listMentors.mockResolvedValue({ items: [mentor], nextCursor: null });
    mocks.getRecommendations.mockResolvedValue({ items: [] });
    mocks.getPaymentsConfig.mockResolvedValue({
      enabled: false,
      provider: "disabled",
    });
    mocks.getOnboarding.mockResolvedValue({
      options: {
        areas: [
          { id: "a-tech", name: "Tecnología", parentId: null },
          { id: "a-ing", name: "Ingeniería", parentId: null },
          { id: "a-sub", name: "Robótica", parentId: "a-ing" },
        ],
        languages: [{ code: "es", name: "Español" }],
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("filters right away when an area chip is tapped, with no apply button", async () => {
    render(<CatalogView />);

    const chip = await screen.findByRole("button", { name: "Ingeniería" });
    expect(
      screen.queryByRole("button", { name: /aplicar filtros/i }),
    ).toBeNull();
    // Sub-areas are not offered as chips.
    expect(screen.queryByRole("button", { name: "Robótica" })).toBeNull();

    fireEvent.click(chip);

    await waitFor(() =>
      expect(mocks.listMentors).toHaveBeenLastCalledWith(
        expect.objectContaining({ areaId: "a-ing" }),
        expect.anything(),
      ),
    );
    expect(chip.getAttribute("aria-pressed")).toBe("true");
  });

  it("filters by country from a select with known options", async () => {
    render(<CatalogView />);

    const select = await screen.findByLabelText("País");
    expect(select.tagName).toBe("SELECT");

    fireEvent.change(select, { target: { value: "CO" } });

    await waitFor(() =>
      expect(mocks.listMentors).toHaveBeenLastCalledWith(
        expect.objectContaining({ country: "CO" }),
        expect.anything(),
      ),
    );
  });

  it("debounces the text search", async () => {
    render(<CatalogView />);
    await screen.findByText("Daniela Ríos");
    vi.useFakeTimers();
    mocks.listMentors.mockClear();

    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "datos" },
    });
    expect(mocks.listMentors).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(mocks.listMentors).toHaveBeenCalledTimes(1);
    expect(mocks.listMentors).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: "datos" }),
      expect.anything(),
    );
  });

  it("hides prices and price filters while payments are disabled", async () => {
    render(<CatalogView />);

    expect(await screen.findByText("Mentoría de carrera")).toBeTruthy();
    await waitFor(() => expect(mocks.getPaymentsConfig).toHaveBeenCalled());

    expect(screen.getByText("45 min")).toBeTruthy();
    expect(screen.queryByText(/S\/|PEN/)).toBeNull();
    expect(screen.queryByLabelText(/precio máximo/i)).toBeNull();
    expect(screen.queryByLabelText(/solo gratuitas/i)).toBeNull();
  });

  it("shows prices and price filters when payments are enabled", async () => {
    mocks.getPaymentsConfig.mockResolvedValue({
      enabled: true,
      provider: "fake",
    });
    render(<CatalogView />);

    expect(await screen.findByText(/45 min · /)).toBeTruthy();
    expect(screen.getByLabelText(/precio máximo/i)).toBeTruthy();
    expect(screen.getByLabelText(/solo gratuitas/i)).toBeTruthy();
  });

  it("renders a compact card with initials and at most two areas", async () => {
    render(<CatalogView />);

    expect(await screen.findByText("DR")).toBeTruthy();
    expect(screen.getByText("Ingeniera de software")).toBeTruthy();
    expect(screen.getByText(/Bio larga/)).toHaveClass("line-clamp-2");
    // Three areas on the mentor, only two chips on the card.
    const list = screen.getByText(/Bio larga/).nextElementSibling;
    expect(list?.querySelectorAll("li")).toHaveLength(2);
    expect(screen.queryByText("Robótica")).toBeNull();
  });
});
