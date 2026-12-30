import type {
  OnboardingData,
  OnboardingQuestion,
  OnboardingRole,
} from "@/lib/api/onboarding";

export interface OnboardingScreen {
  key: string;
  title: string;
  description?: string;
  questions: OnboardingQuestion[];
}

interface Copy {
  title: string;
  description?: string;
}

const PLACE: Copy = { title: "¿Dónde vives?" };

/** Plain questions, as you would ask them in a conversation. */
const COPY: Record<OnboardingRole, Record<string, Copy>> = {
  mentee: {
    stage: { title: "¿En qué momento estás?" },
    primaryAreaId: {
      title: "¿Qué te llama más la atención?",
      description: "Está bien si aún no lo sabes: para eso son las mentoras.",
    },
    areaIds: {
      title: "¿Y qué temas te gustan?",
      description: "Elige hasta 3.",
    },
    mainGoal: { title: "¿Qué te gustaría lograr?" },
    supportTypes: {
      title: "¿En qué quieres que te ayuden?",
      description: "Elige hasta 3.",
    },
    currentLevel: {
      title: "¿Cuánto sabes de ciencia y tecnología?",
      description: "No hay respuesta mala: es para encontrarte a alguien afín.",
    },
    languageCodes: { title: "¿En qué idioma quieres conversar?" },
    availabilityPreferences: {
      title: "¿Cuándo te queda mejor conversar?",
      description: "Elige hasta 2.",
    },
    industries: { title: "¿Qué sectores te interesan?" },
  },
  mentor: {
    professionalRole: { title: "¿A qué te dedicas?" },
    experienceRange: { title: "¿Cuántos años de experiencia tienes?" },
    linkedinUrl: {
      title: "¿Tienes LinkedIn?",
      description:
        "Nos ayuda a revisar tu perfil más rápido. Si no tienes, sigue adelante.",
    },
    primaryAreaId: { title: "¿Cuál es tu área?" },
    areaIds: {
      title: "¿Qué temas conoces mejor?",
      description: "Elige hasta 5.",
    },
    supportTypes: {
      title: "¿En qué puedes ayudar?",
      description: "Elige hasta 5.",
    },
    mentoringLevels: {
      title: "¿Cuánto deben saber ya del tema?",
      description: "Puedes elegir varios.",
    },
    menteeStages: {
      title: "¿En qué etapa están las chicas que quieres orientar?",
      description: "Puedes elegir varias.",
    },
    languageCodes: { title: "¿En qué idioma quieres conversar?" },
    availabilityPreferences: {
      title: "¿Cuándo te queda mejor conversar?",
      description: "Elige hasta 2. Los horarios exactos los defines después.",
    },
    industries: { title: "¿En qué sectores has trabajado?" },
  },
};

/** Optional and not needed to match: asked only when editing answers. */
const EDIT_ONLY = new Set(["industries"]);

/** One decision per screen; only city and country go together. */
export function buildScreens(
  data: Pick<OnboardingData, "role" | "steps">,
  { editing = false }: { editing?: boolean } = {},
): OnboardingScreen[] {
  const questions = data.steps.flatMap((step) => step.questions);
  const place = questions.filter(
    ({ code }) => code === "city" || code === "country",
  );
  const screens: OnboardingScreen[] = place.length
    ? [{ key: "place", ...PLACE, questions: place }]
    : [];

  for (const question of questions) {
    if (place.includes(question)) continue;
    if (!editing && EDIT_ONLY.has(question.code) && !question.required) {
      continue;
    }

    const copy = COPY[data.role][question.code] ?? {
      title: question.label,
      description: question.help,
    };
    screens.push({ key: question.code, ...copy, questions: [question] });
  }

  return screens;
}

export function firstPendingScreen(
  screens: OnboardingScreen[],
  missing: string[],
): number {
  const index = screens.findIndex((screen) =>
    screen.questions.some(({ code }) => missing.includes(code)),
  );

  return Math.max(index, 0);
}

/** The chosen answers of a screen, in words. */
export function describeAnswer(
  screen: OnboardingScreen,
  data: Pick<OnboardingData, "answers" | "options">,
): string {
  const words = screen.questions.flatMap((question) => {
    const raw = data.answers[question.code];
    const values = Array.isArray(raw) ? raw : raw ? [raw] : [];

    return values.map((value) => {
      const id = String(value);

      return (
        question.options?.find((option) => option.value === id)?.label ??
        data.options.areas.find((area) => area.id === id)?.name ??
        data.options.languages.find((language) => language.code === id)?.name ??
        id
      );
    });
  });

  return words.join(", ") || "Sin responder";
}
