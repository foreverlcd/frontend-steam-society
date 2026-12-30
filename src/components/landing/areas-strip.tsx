import { cn } from "@/lib/cn";

const AREAS = [
  {
    letter: "S",
    name: "Ciencia",
    questions: [
      "¿Cómo es un día en un laboratorio?",
      "¿Se puede vivir de investigar?",
    ],
    tone: "bg-area-3 text-area-3-ink",
  },
  {
    letter: "T",
    name: "Tecnología",
    questions: [
      "¿Tengo que saber programar antes de empezar?",
      "¿Cómo armo mi primer portafolio?",
    ],
    tone: "bg-brand-600 text-white",
  },
  {
    letter: "E",
    name: "Ingeniería",
    questions: [
      "¿Qué ingeniería va conmigo?",
      "¿Cómo es ser la única mujer del equipo?",
    ],
    tone: "bg-area-5 text-area-5-ink",
  },
  {
    letter: "A",
    name: "Arte",
    questions: [
      "¿El diseño también es una carrera STEAM?",
      "¿Cómo junto lo creativo con lo técnico?",
    ],
    tone: "bg-accent-300 text-ink",
  },
  {
    letter: "M",
    name: "Matemáticas",
    questions: [
      "¿Y si en el colegio no me iba bien?",
      "¿En qué trabaja una matemática?",
    ],
    tone: "bg-ink text-white",
  },
];

/** Five panels that cross the screen; without support, a strip to swipe. */
export function AreasStrip() {
  return (
    <section className="areas" aria-labelledby="areas-title">
      <div className="areas-stage flex flex-col justify-center pt-20 pb-6">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <h2
            id="areas-title"
            className="font-display text-ink max-w-[20ch] text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl lg:max-w-none"
          >
            Pregunta lo que no sale en Google
          </h2>
        </div>
        <ul
          // Without the animation it scrolls sideways, also with the keyboard.
          tabIndex={0}
          className="areas-track focus-visible:ring-brand-500 mt-4 rounded-3xl focus-visible:ring-2 focus-visible:outline-none sm:mt-6"
          aria-label="Áreas STEAM"
        >
          {AREAS.map((area) => (
            <li
              key={area.letter}
              className={cn(
                "relative flex h-[min(58svh,30rem)] min-h-80 flex-col justify-between overflow-hidden rounded-3xl p-6 sm:p-8",
                area.tone,
              )}
            >
              <span
                aria-hidden="true"
                className="font-display absolute -right-3 -bottom-16 text-[17rem] leading-none font-extrabold opacity-15 select-none"
              >
                {area.letter}
              </span>
              <h3 className="font-display text-2xl font-bold sm:text-3xl">
                {area.name}
              </h3>
              <ul className="relative space-y-4 text-xl leading-snug font-medium sm:text-2xl">
                {area.questions.map((question) => (
                  <li key={question} className="max-w-[20ch]">
                    {question}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
