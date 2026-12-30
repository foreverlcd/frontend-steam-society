import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MinNoticeCard } from "./min-notice-card";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ refresh: mocks.refresh }),
}));

vi.mock("@/lib/api/profiles", () => ({
  getProfile: mocks.getProfile,
  updateProfile: mocks.updateProfile,
}));

describe("MinNoticeCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getProfile.mockResolvedValue({
      role: "mentor",
      profile: { minNoticeHours: 24 },
    });
  });

  it("saves only the minimum notice", async () => {
    mocks.updateProfile.mockResolvedValue({});
    render(<MinNoticeCard />);

    const select = await screen.findByLabelText(/Anticipación mínima/);
    expect(select).toHaveValue("24");
    fireEvent.change(select, { target: { value: "2" } });
    expect(mocks.updateProfile).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Guardar anticipación" }),
    );

    expect(await screen.findByText("Anticipación guardada.")).toBeVisible();
    expect(mocks.updateProfile).toHaveBeenCalledWith({ minNoticeHours: 2 });
  });

  it("keeps the choice and shows an error when saving fails", async () => {
    mocks.updateProfile.mockRejectedValue(new Error("boom"));
    render(<MinNoticeCard />);

    const select = await screen.findByLabelText(/Anticipación mínima/);
    fireEvent.change(select, { target: { value: "2" } });
    expect(mocks.updateProfile).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Guardar anticipación" }),
    );

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(select).toHaveValue("2");
    expect(screen.queryByText("Anticipación guardada.")).toBeNull();
  });

  it("keeps a stored value that is not in the list", async () => {
    mocks.getProfile.mockResolvedValue({
      role: "mentor",
      profile: { minNoticeHours: 5 },
    });
    render(<MinNoticeCard />);

    expect(await screen.findByLabelText(/Anticipación mínima/)).toHaveValue(
      "5",
    );
  });
});
