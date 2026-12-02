import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api/client";
import { AuthProvider } from "@/lib/auth/auth-context";
import { RegisterForm } from "./register-form";

const authMocks = vi.hoisted(() => ({
  getMe: vi.fn(),
  login: vi.fn(),
  loginWithSecondFactor: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
}));

vi.mock("@/lib/api/auth", () => authMocks);

function fill(birthDate: string) {
  render(
    <AuthProvider>
      <RegisterForm />
    </AuthProvider>,
  );
  fireEvent.change(screen.getByLabelText("Fecha de nacimiento"), {
    target: { value: birthDate },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  fireEvent.change(screen.getByLabelText("Correo electrónico"), {
    target: { value: "new@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Contraseña"), {
    target: { value: "test-only-password-123" },
  });
}

describe("RegisterForm consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMocks.getMe.mockRejectedValue(
      new ApiError(401, "AUTH_REQUIRED", "Authentication required"),
    );
    authMocks.register.mockReturnValue(new Promise(() => undefined));
  });

  it("requires accepting the terms", async () => {
    fill("2000-01-01");
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));

    expect(await screen.findByText(/acepta los términos/)).toBeTruthy();
    expect(authMocks.register).not.toHaveBeenCalled();
  });

  it("sends acceptTerms for an adult without asking a guardian", async () => {
    fill("2000-01-01");
    expect(screen.queryByLabelText(/menos de 14 años/)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Acepto los/));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));

    await waitFor(() => expect(authMocks.register).toHaveBeenCalled());
    expect(authMocks.register.mock.calls[0][0]).toMatchObject({
      acceptTerms: true,
      guardianConsent: undefined,
      guardianEmail: undefined,
    });
  });

  it("asks for the guardian e-mail and consent under 14", async () => {
    const year = new Date().getFullYear() - 10;
    fill(`${year}-01-01`);
    fireEvent.click(screen.getByLabelText(/Acepto los/));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(
      await screen.findByText(/correo válido de tu madre, padre o tutor/),
    ).toBeTruthy();

    const guardianField = screen.getByLabelText(
      "Correo de tu madre, padre o tutor",
    );
    fireEvent.change(guardianField, { target: { value: "new@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(await screen.findByText(/distinto del tuyo/)).toBeTruthy();

    fireEvent.change(guardianField, {
      target: { value: "parent@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(await screen.findByText(/debe autorizar tu registro/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/menos de 14 años/));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));

    await waitFor(() => expect(authMocks.register).toHaveBeenCalled());
    expect(authMocks.register.mock.calls[0][0]).toMatchObject({
      acceptTerms: true,
      guardianConsent: true,
      guardianEmail: "parent@example.com",
    });
  });

  it("shows step 1 of 2 and requires a birth date to continue", () => {
    render(
      <AuthProvider>
        <RegisterForm />
      </AuthProvider>,
    );
    expect(screen.getByText("Paso 1 de 2")).toBeTruthy();
    expect(screen.queryByLabelText("Correo electrónico")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByText("Ingresa tu fecha de nacimiento.")).toBeTruthy();
    expect(screen.getByText("Paso 1 de 2")).toBeTruthy();
  });

  it("moves focus to the step title and keeps data when going back", () => {
    fill("2000-01-01");
    expect(screen.getByText("Paso 2 de 2")).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Crea tu cuenta" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Volver" }));
    expect(screen.getByText("Paso 1 de 2")).toBeTruthy();
    expect(
      (screen.getByLabelText("Fecha de nacimiento") as HTMLInputElement).value,
    ).toBe("2000-01-01");

    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(
      (screen.getByLabelText("Correo electrónico") as HTMLInputElement).value,
    ).toBe("new@example.com");
    expect(
      (screen.getByLabelText("Contraseña") as HTMLInputElement).value,
    ).toBe("test-only-password-123");
  });

  it("has a single password field with an show/hide toggle that names its state", () => {
    fill("2000-01-01");
    expect(screen.queryByLabelText("Repite la contraseña")).toBeNull();

    const input = screen.getByLabelText("Contraseña") as HTMLInputElement;
    expect(input.type).toBe("password");
    const show = screen.getByRole("button", { name: "Mostrar contraseña" });
    expect(show.textContent).toBe("Mostrar");

    fireEvent.click(show);
    expect(input.type).toBe("text");
    const hide = screen.getByRole("button", { name: "Ocultar contraseña" });
    expect(hide.textContent).toBe("Ocultar");

    fireEvent.click(hide);
    expect(input.type).toBe("password");
    expect(
      screen.getByRole("button", { name: "Mostrar contraseña" }),
    ).toBeTruthy();
  });

  it("rejects a password shorter than 12 characters", async () => {
    fill("2000-01-01");
    fireEvent.change(screen.getByLabelText("Contraseña"), {
      target: { value: "test-only" },
    });
    fireEvent.click(screen.getByLabelText(/Acepto los/));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));

    expect(await screen.findByText(/al menos 12 caracteres/)).toBeTruthy();
    expect(authMocks.register).not.toHaveBeenCalled();
  });
});
