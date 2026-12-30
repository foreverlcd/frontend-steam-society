import {
  CalendarCheck,
  MessageCircle,
  Search,
  Video,
  type LucideIcon,
} from "lucide-react";

type Item = [icon: LucideIcon, text: string];

const STEPS: Record<"mentee" | "mentor", Item[]> = {
  mentee: [
    [Search, "Elige una mentora"],
    [CalendarCheck, "Pide el día y la hora que prefieras"],
    [Video, "Cuando acepte, conversan por videollamada aquí mismo"],
  ],
  mentor: [
    [MessageCircle, "Una chica te pide una sesión"],
    [CalendarCheck, "Tú decides si la aceptas"],
    [Video, "Conversan por videollamada aquí mismo"],
  ],
};

/** How it works, next to the main thing to do. The menu has the links. */
export function HomeAside({ role }: { role: "mentee" | "mentor" }) {
  return (
    <aside>
      <section className="border-line rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="text-ink text-lg font-semibold">Cómo funciona</h2>
        <ol className="mt-4 space-y-4">
          {STEPS[role].map(([Icon, text], index) => (
            <li key={text} className="flex items-center gap-3">
              <span className="bg-brand-50 text-brand-700 grid size-10 shrink-0 place-items-center rounded-xl">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="text-ink text-sm leading-5">
                <strong className="font-semibold">{index + 1}.</strong> {text}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}
