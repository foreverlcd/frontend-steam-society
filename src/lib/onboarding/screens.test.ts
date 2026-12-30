import { describe, expect, it } from "vitest";
import type { OnboardingData } from "@/lib/api/onboarding";
import { buildScreens, describeAnswer, firstPendingScreen } from "./screens";

const question = (code: string, required = true) => ({
  code,
  label: code,
  type: "single_select",
  required,
  options: [{ value: "school", label: "En el colegio" }],
});

const data = {
  role: "mentee",
  steps: [
    {
      code: "a",
      title: "A",
      questions: [question("city"), question("country"), question("stage")],
    },
    { code: "b", title: "B", questions: [question("industries", false)] },
  ],
  answers: { stage: "school" },
  options: { areas: [], languages: [] },
} as unknown as OnboardingData;

describe("onboarding screens", () => {
  it("asks one thing per screen, and optional sectors only when editing", () => {
    expect(buildScreens(data).map(({ key }) => key)).toEqual([
      "place",
      "stage",
    ]);
    expect(buildScreens(data, { editing: true }).map(({ key }) => key)).toEqual(
      ["place", "stage", "industries"],
    );
  });

  it("continues where something is missing", () => {
    const screens = buildScreens(data);

    expect(firstPendingScreen(screens, ["stage"])).toBe(1);
    expect(firstPendingScreen(screens, [])).toBe(0);
  });

  it("describes answers in words", () => {
    const [place, stage] = buildScreens(data);

    expect(describeAnswer(stage, data)).toBe("En el colegio");
    expect(describeAnswer(place, data)).toBe("Sin responder");
  });
});
