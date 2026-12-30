import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CallInfo } from "@/lib/api/calls";
import type { RoomPerson } from "@/lib/call/use-room";
import { RoomPeople } from "./room-people";

const mocks = vi.hoisted(() => ({
  attendees: vi.fn(),
  remove: vi.fn(),
  mute: vi.fn(),
}));

vi.mock("@/lib/api/group-sessions", () => ({
  listAttendees: mocks.attendees,
  removeAttendee: mocks.remove,
  muteEveryone: mocks.mute,
}));
vi.mock("@/components/safety/report-dialog", () => ({
  ReportDialog: (props: { person: { id: string }; bookingId?: string }) => (
    <div data-testid="report">{`${props.person.id}|${props.bookingId}`}</div>
  ),
}));

const person = (id: string, extra: Partial<RoomPerson> = {}): RoomPerson => ({
  id,
  name: id,
  host: false,
  me: false,
  micOn: true,
  speaking: false,
  camera: null,
  screen: null,
  audio: [],
  ...extra,
});

function show(role: "mentor" | "mentee") {
  render(
    <RoomPeople
      info={
        {
          bookingId: role === "mentee" ? "b-me" : null,
          sessionId: "s1",
          role,
        } as CallInfo
      }
      people={[
        person("ana", { host: true, me: role === "mentor" }),
        person("camila", { me: role === "mentee" }),
        person("andrea"),
      ]}
      onClose={vi.fn()}
    />,
  );
}

describe("RoomPeople", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lets the mentor mute everybody and remove one person", async () => {
    mocks.attendees.mockResolvedValue({
      items: [
        { bookingId: "b-camila", userId: "camila" },
        { bookingId: "b-andrea", userId: "andrea" },
      ],
    });
    show("mentor");
    fireEvent.click(screen.getByRole("button", { name: "Silenciar a todas" }));
    expect(await screen.findByText(/Silenciaste a todas/)).toBeInTheDocument();
    expect(mocks.mute).toHaveBeenCalledWith("s1");

    fireEvent.click(screen.getByRole("button", { name: "Sacar a andrea" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sacar" }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith("b-andrea"));
  });

  it("only lets a mentee report, with her booking just for the mentor", () => {
    show("mentee");
    expect(screen.queryByRole("button", { name: /^Sacar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Silenciar/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reportar a ana" }));
    expect(screen.getByTestId("report")).toHaveTextContent("ana|b-me");
    fireEvent.click(screen.getByRole("button", { name: "Reportar a andrea" }));
    expect(screen.getByTestId("report")).toHaveTextContent("andrea|undefined");
  });
});
