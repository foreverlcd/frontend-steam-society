import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GroupsView } from "./groups-view";
import { MentorGroups } from "./mentor-groups";

const api = vi.hoisted(() => ({
  listGroupSessions: vi.fn(),
  createGroupSession: vi.fn(),
  cancelGroupSession: vi.fn(),
  listAttendees: vi.fn(),
  removeAttendee: vi.fn(),
}));
const auth = vi.hoisted(() => ({ user: { id: "m1" }, refresh: vi.fn() }));

vi.mock("@/lib/auth/auth-context", () => ({ useAuth: () => auth }));
vi.mock("@/lib/api/group-sessions", () => api);

const session = (startsIn: number) => ({
  id: "s1",
  title: "Estudiar ingeniería",
  description: null,
  startsAt: new Date(Date.now() + startsIn).toISOString(),
  endsAt: new Date(Date.now() + startsIn + 3_600_000).toISOString(),
  capacity: 10,
  seatsLeft: 9,
  mentor: { id: "m1", firstName: "Ana", lastName: "Paz", headline: null },
});

const show = (...items: unknown[]) =>
  api.listGroupSessions.mockResolvedValue({ enabled: true, items });

describe("the mentor's groups", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens the door 15 minutes before", async () => {
    show(session(60 * 60_000));
    const { unmount } = render(<MentorGroups />);
    expect(await screen.findByText(/15 minutos antes/)).toBeInTheDocument();
    unmount();

    show(session(10 * 60_000));
    render(<MentorGroups />);
    expect(
      await screen.findByRole("link", { name: "Entrar a la reunión" }),
    ).toHaveAttribute("href", "/call/group/s1");
  });

  it("asks before cancelling and says who was told", async () => {
    show(session(60 * 60_000));
    api.cancelGroupSession.mockResolvedValue({ cancelledSeats: 1 });
    render(<MentorGroups />);
    fireEvent.click(
      await screen.findByRole("button", { name: /^Cancelar la reunión/ }),
    );
    expect(api.cancelGroupSession).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
    expect(await screen.findByText(/Avisamos por correo/)).toBeInTheDocument();
    expect(screen.queryByText("Estudiar ingeniería")).toBeNull();
  });

  it("creates a session at the hour the mentor chose", async () => {
    show();
    api.createGroupSession.mockResolvedValue(session(60 * 60_000));
    render(<GroupsView />);
    fireEvent.change(screen.getByLabelText("¿De qué van a conversar?"), {
      target: { value: "Becas" },
    });
    fireEvent.change(screen.getByLabelText("Día"), {
      target: { value: "2030-01-10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Crear reunión" }));
    await waitFor(() =>
      expect(api.createGroupSession).toHaveBeenCalledWith({
        title: "Becas",
        description: null,
        startsAt: new Date("2030-01-10T18:00").toISOString(),
        durationMinutes: 60,
        capacity: 10,
      }),
    );
    expect(await screen.findByText(/Ya pueden inscribirse/)).toBeVisible();
  });
});
