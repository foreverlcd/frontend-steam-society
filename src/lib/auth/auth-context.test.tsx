import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { AuthProvider, useAuth } from "./auth-context";

const mocks = vi.hoisted(() => ({ getMe: vi.fn() }));

vi.mock("@/lib/api/auth", () => ({
  getMe: mocks.getMe,
  login: vi.fn(),
  loginWithSecondFactor: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
}));

const me = { id: "u1", email: "ana@example.com", role: "mentee" };
let refresh: () => Promise<void>;

function Probe() {
  const auth = useAuth();
  // eslint-disable-next-line react-hooks/globals
  refresh = auth.refresh;
  return <p>{`${auth.status} ${auth.user?.email ?? "nobody"}`}</p>;
}

describe("refresh", () => {
  beforeEach(async () => {
    mocks.getMe.mockReset();
    mocks.getMe.mockResolvedValueOnce(me);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    // The first render is slow when the whole suite runs at once.
    await screen.findByText("authenticated ana@example.com", undefined, {
      timeout: 5_000,
    });
  });

  it("keeps the session when the network fails", async () => {
    mocks.getMe.mockRejectedValueOnce(new Error("offline"));
    await act(() => refresh());
    expect(
      screen.getByText("authenticated ana@example.com"),
    ).toBeInTheDocument();
  });

  it("closes it when the API says it expired", async () => {
    mocks.getMe.mockRejectedValueOnce(
      new ApiError(401, "UNAUTHENTICATED", "Sesión expirada"),
    );
    await act(() => refresh());
    expect(screen.getByText("unauthenticated nobody")).toBeInTheDocument();
  });
});
