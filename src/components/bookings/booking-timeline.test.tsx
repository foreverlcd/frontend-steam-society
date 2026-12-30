import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BookingTimeline } from "./booking-timeline";

describe("BookingTimeline", () => {
  it("renders an ordered list with the current step marked", () => {
    render(
      <BookingTimeline
        status="requested"
        expiresAt="2030-01-03T15:00:00.000Z"
      />,
    );

    const list = screen.getByRole("list", { name: "Progreso de la reserva" });
    expect(list.tagName).toBe("OL");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    const current = screen.getByRole("listitem", { current: "step" });
    expect(current).toHaveTextContent("La mentora responde");
    expect(current).toHaveTextContent(/Tiene hasta el .* para\s+responder/);
  });

  it("marks the session as current once confirmed", () => {
    render(<BookingTimeline status="confirmed" />);

    expect(screen.getByRole("listitem", { current: "step" })).toHaveTextContent(
      "Conversan por videollamada",
    );
  });

  it("renders nothing when the booking ended without a session", () => {
    const { container } = render(<BookingTimeline status="declined" />);

    expect(container).toBeEmptyDOMElement();
  });
});
