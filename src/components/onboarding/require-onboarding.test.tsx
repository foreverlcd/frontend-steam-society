import { render, screen, waitFor } from "@testing-library/react";
import { Activity } from "react";
import { describe, expect, it, vi } from "vitest";
import { RequireOnboarding } from "./require-onboarding";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  getOnboarding: vi.fn(),
}));

vi.mock("next/navigation", () => {
  const router = { replace: mocks.replace };
  return { useRouter: () => router };
});
vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/lib/api/onboarding", () => ({
  getOnboarding: mocks.getOnboarding,
}));

function page(mode: "visible" | "hidden") {
  return (
    <Activity mode={mode}>
      <RequireOnboarding>
        <p>Mi inicio</p>
      </RequireOnboarding>
    </Activity>
  );
}

describe("RequireOnboarding", () => {
  it("sends to the questions once, not again after finishing them", async () => {
    mocks.getOnboarding.mockResolvedValueOnce({
      completion: { complete: false, missing: ["city"] },
    });
    const { rerender } = render(page("visible"));
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/onboarding"),
    );
    expect(screen.queryByText("Mi inicio")).not.toBeInTheDocument();

    // Next hides the page instead of unmounting it.
    rerender(page("hidden"));
    mocks.getOnboarding.mockResolvedValueOnce({
      completion: { complete: true, missing: [] },
    });
    rerender(page("visible"));

    expect(await screen.findByText("Mi inicio")).toBeVisible();
    expect(mocks.replace).toHaveBeenCalledTimes(1);
  });

  it("opens the app when the answers cannot be loaded", async () => {
    mocks.getOnboarding.mockRejectedValueOnce(new Error("offline"));
    render(page("visible"));
    expect(await screen.findByText("Mi inicio")).toBeInTheDocument();
  });
});
