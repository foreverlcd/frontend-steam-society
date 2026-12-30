import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GatherHero } from "./gather-hero";

describe("GatherHero", () => {
  it("offers the three ways in, each to its place", () => {
    render(<GatherHero />);

    const links = screen
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]);
    expect(links).toEqual([
      ["Encuentra tu mentora", "/register?role=mentee"],
      ["Quiero ser mentora", "/register?role=mentor"],
      ["Ver mentoras sin crear cuenta", "/mentors"],
    ]);
  });

  it("keeps the portraits decorative, never passed off as a profile", () => {
    const { container } = render(<GatherHero />);

    expect(container.querySelectorAll("img")).toHaveLength(6);
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });
});
