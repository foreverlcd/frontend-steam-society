import { Check, Mic, PhoneOff, Video } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Portrait } from "@/components/landing/portrait";
import { cn } from "@/lib/cn";

const STEPS: { title: string; body: string; tone: string; art: ReactNode }[] = [
  {
    title: "Cuéntanos qué te interesa",
    body: "Crea tu cuenta gratis y responde unas preguntas cortas, una por pantalla.",
    tone: "bg-brand-100",
    art: <Answers />,
  },
  {
    title: "Elige a tu mentora",
    body: "Te sugerimos mentoras y te decimos por qué encajan contigo. También puedes verlas todas.",
    tone: "bg-area-5",
    art: <Suggestions />,
  },
  {
    title: "Pide un horario",
    body: "Escoge una hora libre. Cuando la mentora acepta, te avisamos por correo.",
    tone: "bg-area-3",
    art: <Slots />,
  },
  {
    title: "Conversen por videollamada",
    body: "Entras desde Steam Society, sin instalar nada. La llamada no se graba.",
    tone: "bg-accent-100",
    art: <Call />,
  },
];

/** Cards that pile up while you scroll, one per step. */
export function StepsStack() {
  return (
    <section
      id="como-funciona"
      aria-labelledby="como-funciona-title"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28"
    >
      <h2
        id="como-funciona-title"
        className="font-display text-ink max-w-[18ch] text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl"
      >
        De la duda a la conversación en cuatro pasos
      </h2>
      <ol className="steps mt-10 space-y-6">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            style={
              {
                "--i": index,
                top: `calc(5.5rem + ${index} * 1rem)`,
              } as CSSProperties
            }
            className={cn(
              "border-line grid min-h-[26rem] items-center gap-6 overflow-hidden rounded-3xl border p-6 shadow-sm sm:p-10 md:grid-cols-2 [@media(min-height:44rem)]:sticky",
              step.tone,
            )}
          >
            <div>
              <span className="font-display text-ink text-5xl font-extrabold sm:text-7xl">
                {index + 1}
              </span>
              <h3 className="font-display text-ink mt-4 text-2xl font-bold tracking-tight text-balance sm:text-4xl">
                {step.title}
              </h3>
              <p className="text-ink/80 mt-3 max-w-md text-base leading-7 sm:text-lg">
                {step.body}
              </p>
            </div>
            <div aria-hidden="true" className="mx-auto w-full max-w-sm">
              {step.art}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const PANEL = "rounded-2xl bg-white p-4 shadow-lg sm:p-5";

function Answers() {
  return (
    <div className={PANEL}>
      <p className="text-ink font-semibold">¿Qué te llama más la atención?</p>
      <ul className="mt-3 space-y-2 text-sm font-medium">
        {["Ciencia", "Tecnología", "Matemáticas"].map((name, index) => (
          <li
            key={name}
            className={cn(
              "flex items-center justify-between rounded-xl border px-4 py-3",
              index === 1
                ? "border-brand-600 bg-brand-50 text-brand-800"
                : "border-line text-ink",
            )}
          >
            {name}
            {index === 1 ? <Check className="size-4" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Suggestions() {
  return (
    <div className="grid grid-cols-3 items-end gap-3">
      <Portrait index={4} className="-rotate-3 shadow-lg" />
      <Portrait
        index={1}
        className="ring-brand-600 scale-110 shadow-xl ring-4"
      />
      <Portrait index={3} className="rotate-3 shadow-lg" />
    </div>
  );
}

function Slots() {
  return (
    <div className={PANEL}>
      <p className="text-ink font-semibold">Miércoles</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm font-semibold">
        {["5:00 p. m.", "6:00 p. m.", "7:00 p. m.", "8:00 p. m."].map(
          (slot, index) => (
            <span
              key={slot}
              className={cn(
                "rounded-xl border py-3",
                index === 2
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-brand-300 text-brand-800",
              )}
            >
              {slot}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

function Call() {
  return (
    <div className="bg-ink rounded-2xl p-3 shadow-lg">
      <div className="relative">
        <Portrait index={0} wide />
        <div className="absolute right-2 bottom-2 w-1/4">
          <Portrait index={2} className="ring-2 ring-white" />
        </div>
      </div>
      <div className="mt-3 flex justify-center gap-3 text-white">
        {[Mic, Video, PhoneOff].map((Icon, index) => (
          <span
            key={index}
            className={cn(
              "grid size-10 place-items-center rounded-full",
              index === 2 ? "bg-danger-600" : "bg-white/15",
            )}
          >
            <Icon className="size-5" />
          </span>
        ))}
      </div>
    </div>
  );
}
