import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecommendationsSection } from "./recommendations-section";

const mocks = vi.hoisted(() => ({
  getRecommendations: vi.fn(),
  auth: { user: { id: "u1", role: "mentee" }, refresh: vi.fn() },
}));

vi.mock("@/lib/auth/auth-context", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/lib/api/catalog", () => ({
  getRecommendations: mocks.getRecommendations,
}));

function items(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    mentorId: `m${i}`,
    score: 0.8,
    reason: "Comparte tu interés en Tecnología.",
    mentor: {
      firstName: `Mentora ${i}`,
      lastName: null,
      headline: null,
      offerings: [],
    },
  }));
}

describe("RecommendationsSection", () => {
  it.each([
    [1, true],
    [2, true],
    [3, false],
  ])("with %i mentors, invites to the catalog: %s", async (count, invites) => {
    mocks.getRecommendations.mockResolvedValue({ items: items(count) });
    render(<RecommendationsSection />);

    await screen.findByText("Mentora 0");
    expect(screen.queryByText("Conoce a más mentoras") !== null).toBe(invites);
  });
});
