import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Progress } from "@/components/ui/progress";

/**
 * One task, nothing else: no menu, one way forward and one way back. Used
 * while someone completes their profile.
 */
export function FlowShell({
  progress,
  onBack,
  exit,
  children,
}: {
  progress?: { value: number; max: number };
  onBack?: () => void;
  exit?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="lg:border-line mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 sm:px-8 lg:my-10 lg:min-h-0 lg:max-w-2xl lg:rounded-3xl lg:border lg:bg-white lg:px-12 lg:pt-4 lg:pb-6 lg:shadow-sm">
      <header className="flex min-h-16 items-center justify-between gap-3">
        <Logo />
        {exit}
      </header>
      {progress ? (
        <div className="flex items-center gap-3 pt-2">
          <Progress
            value={progress.value}
            max={progress.max}
            label="Tu avance"
            className="flex-1"
          />
          <span className="text-muted text-sm">
            {progress.value} de {progress.max}
          </span>
        </div>
      ) : null}
      <div className="min-h-12 pt-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="text-brand-700 hover:bg-brand-50 focus-visible:ring-brand-500 -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            <ArrowLeft aria-hidden="true" className="size-4" /> Atrás
          </button>
        ) : null}
      </div>
      <main className="flex flex-1 flex-col pt-3">{children}</main>
    </div>
  );
}

/** Keeps the main button in the same place, always reachable with the thumb. */
export function FlowActions({ children }: { children: ReactNode }) {
  return (
    <div
      data-flow-actions=""
      className="bg-canvas sticky bottom-0 mt-auto flex flex-col gap-2 py-4 lg:static lg:mt-4 lg:bg-white"
    >
      {children}
    </div>
  );
}

export function FlowTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6">
      <h1
        tabIndex={-1}
        className="text-ink text-2xl leading-tight font-semibold tracking-tight text-balance outline-none sm:text-3xl"
      >
        {title}
      </h1>
      {description ? (
        <p className="text-muted mt-2 text-base leading-6">{description}</p>
      ) : null}
    </div>
  );
}
