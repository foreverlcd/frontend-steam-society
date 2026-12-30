import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { OpenGroups } from "./open-groups";

const mocks = vi.hoisted(() => ({
  user: null as { role: string } | null,
  list: vi.fn(),
  join: vi.fn(),
  listBookings: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ user: mocks.user, refresh: vi.fn() }),
}));
vi.mock("@/lib/api/bookings", () => ({ listBookings: mocks.listBookings }));
vi.mock("@/lib/api/group-sessions", () => ({
  listGroupSessions: mocks.list,
  joinGroupSession: mocks.join,
}));

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: "s1",
    title: "Estudiar ingeniería",
    description: null,
    startsAt: "2030-01-10T15:00:00.000Z",
    endsAt: "2030-01-10T16:00:00.000Z",
    capacity: 10,
    seatsLeft: 3,
    mentor: { id: "m1", firstName: "Ana", lastName: "Paz", headline: null },
    ...overrides,
  };
}

const show = (...items: unknown[]) =>
  mocks.list.mockResolvedValue({ enabled: true, items });

describe("OpenGroups", () => {
  beforeEach(() => {
    mocks.user = { role: "mentee" };
    mocks.join.mockReset();
    mocks.listBookings.mockResolvedValue({ items: [], nextCursor: null });
  });

  it("takes a seat with one tap and says where to find it", async () => {
    show(session());
    mocks.join.mockResolvedValue({ bookingId: "b1" });
    render(<OpenGroups />);

    expect(await screen.findByText("Quedan 3 lugares.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Unirme a/ }));

    expect(await screen.findByText("Ya tienes tu lugar.")).toBeInTheDocument();
    expect(mocks.join).toHaveBeenCalledWith("s1");
    expect(
      screen.getByRole("link", { name: "Ver en mis sesiones" }),
    ).toHaveAttribute("href", "/dashboard/bookings");
  });

  it("explains it when the last seat went to someone else", async () => {
    show(session({ seatsLeft: 1 }));
    mocks.join.mockRejectedValue(
      new ApiError(409, "GROUP_SESSION_FULL", "full"),
    );
    render(<OpenGroups />);
    const button = await screen.findByRole("button", { name: /^Unirme a/ });
    show(session({ seatsLeft: 0 }));
    fireEvent.click(button);

    expect(
      await screen.findByText("Ya no quedan lugares en esta reunión."),
    ).toBeInTheDocument();
    expect(await screen.findByText("Ya no quedan lugares.")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /^Unirme a/ }),
    ).not.toBeInTheDocument();
  });

  it("remembers the sessions already joined", async () => {
    show(session());
    mocks.listBookings.mockResolvedValue({
      items: [{ session: { id: "s1" } }],
      nextCursor: null,
    });
    render(<OpenGroups />);
    expect(await screen.findByText("Ya tienes tu lugar.")).toBeInTheDocument();
  });

  it("sends visitors to register and offers mentors no seat", async () => {
    show(session());
    mocks.user = null;
    const { unmount } = render(<OpenGroups />);
    expect(
      await screen.findByRole("link", { name: "Crear mi cuenta para unirme" }),
    ).toHaveAttribute("href", "/register");
    unmount();

    mocks.user = { role: "mentor" };
    render(<OpenGroups />);
    await screen.findByText("Estudiar ingeniería");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
