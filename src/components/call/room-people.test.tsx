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
  ReportDialog: (props: {
    person: { id?: string };
    bookingId?: string;
    groupSeatId?: string;
  }) => (
    <div data-testid="report">
      {`${props.person.id}|${props.bookingId}|${props.groupSeatId}`}
    </div>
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
      items: [{ bookingId: "camila", userId: "u-camila" }],
    });
    show("mentor");
    fireEvent.click(screen.getByRole("button", { name: "Silenciar a todas" }));
    expect(await screen.findByText(/Silenciaste a todas/)).toBeInTheDocument();
    expect(mocks.mute).toHaveBeenCalledWith("s1");

    fireEvent.click(screen.getByRole("button", { name: "Sacar a andrea" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sacar" }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith("andrea"));

    fireEvent.click(screen.getByRole("button", { name: "Reportar a camila" }));
    expect(await screen.findByTestId("report")).toHaveTextContent(
      "u-camila|camila|undefined",
    );
  });

  it("only lets a mentee report: the mentor by id, others by seat", () => {
    show("mentee");
    expect(screen.queryByRole("button", { name: /^Sacar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Silenciar/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reportar a ana" }));
    expect(screen.getByTestId("report")).toHaveTextContent(
      "ana|b-me|undefined",
    );
    fireEvent.click(screen.getByRole("button", { name: "Reportar a andrea" }));
    expect(screen.getByTestId("report")).toHaveTextContent(
      "undefined|undefined|andrea",
    );
  });
});
