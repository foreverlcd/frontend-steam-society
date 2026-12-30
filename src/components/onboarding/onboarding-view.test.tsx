import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { OnboardingData } from "@/lib/api/onboarding";
import { OnboardingView } from "./onboarding-view";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  getOnboarding: vi.fn(),
  updateOnboarding: vi.fn(),
  user: { email: "ana@example.com", emailVerified: true },
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ refresh: mocks.refresh, user: mocks.user }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/lib/api/onboarding", () => ({
  getOnboarding: mocks.getOnboarding,
  updateOnboarding: mocks.updateOnboarding,
}));

const initialData: OnboardingData = {
  version: 1,
  role: "mentee",
  steps: [
    {
      code: "about",
      title: "Cuéntanos sobre ti",
      questions: [
        {
          code: "city",
          label: "Ciudad",
          type: "text",
          required: true,
        },
      ],
    },
  ],
  answers: {},
  completion: { complete: false, missing: ["city"] },
  options: { areas: [], languages: [] },
};

const completedData: OnboardingData = {
  ...initialData,
  answers: { city: "Lima" },
  completion: { complete: true, missing: [] },
};

describe("OnboardingView", () => {
  it("validates the current step before saving", async () => {
    mocks.getOnboarding.mockResolvedValue(initialData);
    render(<OnboardingView />);

    const submit = await screen.findByRole("button", {
      name: "Continuar",
    });

    fireEvent.click(submit);

    expect(await screen.findByText("Completa este campo.")).toBeInTheDocument();
    expect(mocks.updateOnboarding).not.toHaveBeenCalled();
  });

  it("saves the step and shows the completion state", async () => {
    mocks.getOnboarding.mockResolvedValue(initialData);
    mocks.updateOnboarding.mockResolvedValue(completedData);
    render(<OnboardingView />);

    fireEvent.change(await screen.findByLabelText("¿Dónde vives?"), {
      target: { value: "Lima" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => {
      expect(mocks.updateOnboarding).toHaveBeenCalledWith({
        version: 1,
        answers: { city: "Lima" },
      });
    });

    expect(
      await screen.findByRole("heading", {
        name: /Ya buscamos mentoras para ti/,
      }),
    ).toBeInTheDocument();
  });

  it("asks to confirm the e-mail at the end, or later", async () => {
    mocks.user.emailVerified = false;
    mocks.getOnboarding.mockResolvedValue(initialData);
    mocks.updateOnboarding.mockResolvedValue(completedData);
    render(<OnboardingView />);

    fireEvent.change(await screen.findByLabelText("¿Dónde vives?"), {
      target: { value: "Lima" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText(/confirma tu correo/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hacerlo después" }));
    expect(
      screen.getByRole("link", { name: "Ver mis mentoras" }),
    ).toBeInTheDocument();
    mocks.user.emailVerified = true;
  });

  it("lets a mentee go on without choosing an area", async () => {
    const data: OnboardingData = {
      ...initialData,
      steps: [
        {
          code: "goals",
          title: "",
          questions: [
            {
              code: "primaryAreaId",
              label: "Área",
              type: "area_single",
              required: false,
            },
            {
              code: "areaIds",
              label: "Temas",
              type: "area_multi",
              required: false,
              maxSelections: 3,
            },
            { code: "city", label: "Ciudad", type: "text", required: true },
          ],
        },
      ],
      completion: { complete: false, missing: ["city"] },
      options: {
        areas: [
          { id: "a1", name: "Ciencia", parentId: null },
          { id: "a2", name: "Biología", parentId: "a1" },
        ] as OnboardingData["options"]["areas"],
        languages: [],
      },
    };
    mocks.getOnboarding.mockResolvedValue(data);
    mocks.updateOnboarding.mockReset().mockResolvedValue(data);
    render(<OnboardingView />);

    // City goes first and is already filled in when it comes back.
    fireEvent.change(await screen.findByLabelText("¿Dónde vives?"), {
      target: { value: "Cusco" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

    fireEvent.click(await screen.findByLabelText("Ciencia"));
    fireEvent.click(screen.getByRole("button", { name: "Todavía no lo sé" }));

    await waitFor(() =>
      expect(mocks.updateOnboarding).toHaveBeenLastCalledWith({
        version: 1,
        answers: { city: "Cusco" },
      }),
    );
    expect(screen.queryByLabelText("Biología")).not.toBeInTheDocument();
  });

  it("shows the answers when coming back and edits one at a time", async () => {
    mocks.getOnboarding.mockResolvedValue(completedData);
    mocks.updateOnboarding.mockResolvedValue({
      ...completedData,
      answers: { city: "Puno" },
    });
    render(<OnboardingView />);

    fireEvent.click(await screen.findByRole("button", { name: /Lima/ }));
    fireEvent.change(screen.getByLabelText("¿Dónde vives?"), {
      target: { value: "Puno" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByRole("button", { name: /Puno/ }),
    ).toBeInTheDocument();
  });
});
