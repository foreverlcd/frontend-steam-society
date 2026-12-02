import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppHeader } from "./app-header";

const mocks = vi.hoisted(() => ({ user: null as unknown }));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ user: mocks.user, logout: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ replace: vi.fn() }),
}));

describe("AppHeader", () => {
  it.each(["mentee", "mentor", "admin"])("shows Ayuda for %s", (role) => {
    mocks.user = { id: "u1", email: "a@example.com", role };
    render(<AppHeader />);
    expect(screen.getByRole("link", { name: /Ayuda/ })).toHaveAttribute(
      "href",
      "/help",
    );
  });

  it("renders nothing without a session", () => {
    mocks.user = null;
    const { container } = render(<AppHeader />);
    expect(container).toBeEmptyDOMElement();
  });
});
