import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { ApprovalGate } from "./approval-gate";

const getProfile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/profiles", () => ({ getProfile }));

function renderGate() {
  render(<ApprovalGate title="Mis ofertas">formulario</ApprovalGate>);
}

describe("ApprovalGate", () => {
  it("opens for an approved mentor", async () => {
    getProfile.mockResolvedValue({ profile: { status: "approved" } });
    renderGate();
    expect(await screen.findByText("formulario")).toBeInTheDocument();
  });

  it.each([
    [
      "a draft",
      () => getProfile.mockResolvedValue({ profile: { status: "draft" } }),
    ],
    [
      "no profile",
      () =>
        getProfile.mockRejectedValue(
          new ApiError(404, "MENTOR_PROFILE_NOT_FOUND", "Not found"),
        ),
    ],
  ])("explains the wait with %s", async (_case, arrange) => {
    arrange();
    renderGate();
    expect(
      await screen.findByRole("link", { name: "Ver qué me falta" }),
    ).toHaveAttribute("href", "/dashboard");
    expect(screen.queryByText("formulario")).not.toBeInTheDocument();
  });

  it("does not tell a suspended mentor to wait for approval", async () => {
    getProfile.mockResolvedValue({ profile: { status: "suspended" } });
    renderGate();
    expect(await screen.findByText(/está suspendido/)).toBeInTheDocument();
  });

  it("lets the page handle other errors", async () => {
    getProfile.mockRejectedValue(new Error("boom"));
    renderGate();
    expect(await screen.findByText("formulario")).toBeInTheDocument();
  });
});
