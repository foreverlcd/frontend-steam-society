import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ScheduleSetup } from "./schedule-setup";

const mocks = vi.hoisted(() => ({
  getAvailability: vi.fn(),
  listOfferings: vi.fn(),
  createOffering: vi.fn(),
  replaceAvailability: vi.fn(),
}));

vi.mock("@/lib/api/scheduling", () => mocks);
const auth = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth/auth-context", () => ({ useAuth: () => auth }));

describe("ScheduleSetup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAvailability.mockResolvedValue({
      timezone: "America/Lima",
      rules: [],
    });
    mocks.listOfferings.mockResolvedValue({ items: [] });
    mocks.createOffering.mockResolvedValue({
      id: "o1",
      title: "Conversemos sobre tu carrera",
      durationMinutes: 45,
    });
    mocks.replaceAvailability.mockResolvedValue({ rules: [] });
  });

  async function chooseTuesdayAndThursday() {
    fireEvent.click(screen.getByRole("button", { name: "Jueves" }));
    fireEvent.click(screen.getByRole("button", { name: "Martes" }));
    const next = screen.getByRole("button", { name: "Continuar" });
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  }

  it("publishes days, hours and a first free session in one go", async () => {
    render(<ScheduleSetup />);
    await chooseTuesdayAndThursday();
    fireEvent.click(
      screen.getByRole("button", { name: "Publicar mis horarios" }),
    );

    await screen.findByText(/¡Listo!/);
    expect(
      screen.getByText(/martes y jueves, de 7:00 p. m. a 9:00 p. m./),
    ).toBeInTheDocument();
    expect(mocks.createOffering).toHaveBeenCalledWith(
      expect.objectContaining({ isFree: true, durationMinutes: 45 }),
    );
    expect(mocks.replaceAvailability).toHaveBeenCalledWith({
      rules: [2, 4].map((weekday) => ({
        weekday,
        startTime: "19:00",
        endTime: "21:00",
        timezone: "America/Lima",
      })),
    });
  });

  it("does not create the session twice when saving the hours fails", async () => {
    mocks.replaceAvailability.mockRejectedValueOnce(new Error("offline"));
    render(<ScheduleSetup />);
    await chooseTuesdayAndThursday();
    const publish = () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Publicar mis horarios" }),
      );
    publish();
    await screen.findByRole("alert");
    publish();

    expect(await screen.findByText(/¡Listo!/)).toBeInTheDocument();
    expect(mocks.createOffering).toHaveBeenCalledTimes(1);
  });

  it("never replaces a schedule that already exists", async () => {
    mocks.getAvailability.mockResolvedValue({
      timezone: "America/Lima",
      rules: [{ id: "r1" }],
    });
    render(<ScheduleSetup />);

    expect(
      await screen.findByRole("link", { name: "Ver mis horarios" }),
    ).toHaveAttribute("href", "/dashboard/availability");
  });
});
