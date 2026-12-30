import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "./app-header";

const mocks = vi.hoisted(() => ({
  user: null as unknown,
  getProfile: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ user: mocks.user, logout: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/lib/api/profiles", () => ({ getProfile: mocks.getProfile }));

function tabs() {
  const [bar] = screen.getAllByRole("navigation", {
    name: "Navegación principal",
  });

  return within(bar)
    .getAllByRole("link")
    .map((link) => link.textContent);
}

describe("AppHeader", () => {
  beforeEach(() => {
    mocks.getProfile.mockResolvedValue({ profile: { status: "draft" } });
  });

  it("keeps the mentee menu to four tabs", () => {
    mocks.user = { id: "u1", email: "a@example.com", role: "mentee" };
    render(<AppHeader />);
    expect(tabs()).toEqual(["Inicio", "Mentoras", "Sesiones", "Perfil"]);
  });

  it("shows Horarios to a mentor only once approved", async () => {
    mocks.user = { id: "u1", email: "a@example.com", role: "mentor" };
    const { unmount } = render(<AppHeader />);
    expect(tabs()).toEqual(["Inicio", "Sesiones", "Perfil"]);
    unmount();

    mocks.getProfile.mockResolvedValue({ profile: { status: "approved" } });
    render(<AppHeader />);
    expect((await screen.findAllByText("Horarios")).length).toBe(2);
    expect(tabs()).toEqual(["Inicio", "Sesiones", "Horarios", "Perfil"]);
  });

  it.each(["mentee", "mentor", "admin"])("shows Ayuda for %s", (role) => {
    mocks.user = { id: "u1", email: "a@example.com", role };
    render(<AppHeader />);
    for (const link of screen.getAllByRole("link", { name: /Ayuda/ })) {
      expect(link).toHaveAttribute("href", "/help");
    }
  });

  it("names what each section does in the wide menu", () => {
    mocks.user = { id: "u1", email: "a@example.com", role: "mentee" };
    render(<AppHeader />);
    expect(
      screen.getByRole("link", { name: "Buscar mentora" }),
    ).toHaveAttribute("href", "/mentors");
    expect(
      screen.getByRole("button", { name: "Cerrar sesión" }),
    ).toBeInTheDocument();
  });

  it("renders nothing without a session", () => {
    mocks.user = null;
    const { container } = render(<AppHeader />);
    expect(container).toBeEmptyDOMElement();
  });
});
