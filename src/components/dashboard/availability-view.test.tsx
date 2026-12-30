import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AvailabilityView } from "./availability-view";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  getAvailability: vi.fn(),
  replaceAvailability: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/lib/api/scheduling", () => ({
  getAvailability: mocks.getAvailability,
  replaceAvailability: mocks.replaceAvailability,
}));
vi.mock("@/components/dashboard/min-notice-card", () => ({
  MinNoticeCard: () => null,
}));

const rule = (id: string, weekday: number) => ({
  id,
  weekday,
  startTime: "19:00",
  endTime: "21:00",
  timezone: "America/Lima",
  validFrom: "2026-01-01",
  validTo: null,
});

function sentRules(call = -1) {
  return mocks.replaceAvailability.mock.calls.at(call)?.[0].rules;
}

describe("AvailabilityView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAvailability.mockResolvedValue({
      timezone: "America/Lima",
      rules: [rule("a", 2), rule("b", 6)],
    });
    mocks.replaceAvailability.mockResolvedValue({ rules: [] });
  });

  it("saves by itself when a day is turned off, and restores its hours", async () => {
    render(<AvailabilityView />);

    const saturday = await screen.findByRole("checkbox", { name: /Sábado/ });
    fireEvent.click(saturday);
    expect(await screen.findByText(/✓ Guardado/)).toBeInTheDocument();
    expect(sentRules()).toEqual([
      expect.objectContaining({ weekday: 2, validFrom: "2026-01-01" }),
    ]);

    fireEvent.click(saturday);
    await waitFor(() => expect(sentRules()).toHaveLength(2));
    expect(sentRules()[1]).toMatchObject({ weekday: 6, startTime: "19:00" });
  });

  it("never leaves a range backwards", async () => {
    render(<AvailabilityView />);

    fireEvent.change(await screen.findByLabelText("Martes: Desde"), {
      target: { value: "22:00" },
    });
    await waitFor(() => expect(mocks.replaceAvailability).toHaveBeenCalled());
    expect(sentRules()[0]).toMatchObject({
      startTime: "22:00",
      endTime: "23:00",
    });
  });

  it("joins overlapping hours of the same day", async () => {
    mocks.getAvailability.mockResolvedValue({
      timezone: "America/Lima",
      rules: [
        rule("a", 2),
        { ...rule("b", 2), startTime: "21:00", endTime: "22:00" },
      ],
    });
    render(<AvailabilityView />);

    fireEvent.change((await screen.findAllByLabelText("Martes: Desde"))[1], {
      target: { value: "20:00" },
    });
    await waitFor(() => expect(sentRules()).toHaveLength(1));
    expect(sentRules()[0]).toMatchObject({
      startTime: "19:00",
      endTime: "22:00",
    });
  });

  it("says a change was not saved and tries again", async () => {
    mocks.replaceAvailability.mockRejectedValueOnce(new Error("boom"));
    render(<AvailabilityView />);

    fireEvent.click(await screen.findByRole("checkbox", { name: /Lunes/ }));
    expect(await screen.findByText(/No se guardó/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Intentar otra vez" }));
    expect(await screen.findByText(/✓ Guardado/)).toBeInTheDocument();
    expect(sentRules()).toHaveLength(3);
  });

  it("sends quick changes in order, ending with the last one", async () => {
    let finishFirst = () => {};
    mocks.replaceAvailability.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishFirst = resolve)),
    );
    render(<AvailabilityView />);

    fireEvent.click(await screen.findByRole("checkbox", { name: /Lunes/ }));
    await waitFor(() =>
      expect(mocks.replaceAvailability).toHaveBeenCalledTimes(1),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /Jueves/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Viernes/ }));
    expect(mocks.replaceAvailability).toHaveBeenCalledTimes(1);
    finishFirst();

    await waitFor(() => expect(sentRules()).toHaveLength(5));
    expect(mocks.replaceAvailability).toHaveBeenCalledTimes(2);
  });
});
