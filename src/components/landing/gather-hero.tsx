import Link from "next/link";
import { Portrait } from "@/components/landing/portrait";
import { buttonClassName } from "@/components/ui/button";

const PORTRAITS = [0, 1, 2, 3, 4, 5];

/** The portraits start around the headline and settle into a row on scroll. */
export function GatherHero() {
  return (
    <section className="gather" aria-labelledby="hero-title">
      <div className="gather-stage pt-16 pb-12">
        <div className="gather-intro px-5 text-center">
          <h1
            id="hero-title"
            className="font-display text-ink mx-auto max-w-[13ch] text-[2.6rem] leading-[0.98] font-bold tracking-tight text-balance sm:text-6xl lg:text-7xl"
          >
            Habla con una mujer que ya pasó por ahí
          </h1>
          <p className="text-muted mx-auto mt-5 max-w-md text-base leading-7 sm:text-lg">
            Mentorías 1 a 1 por videollamada en ciencia, tecnología, ingeniería,
            arte y matemáticas.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/register?role=mentee"
              className={buttonClassName({ size: "lg" })}
            >
              Encuentra tu mentora
            </Link>
            <Link
              href="/register?role=mentor"
              className={buttonClassName({ variant: "secondary", size: "lg" })}
            >
              Quiero ser mentora
            </Link>
          </div>
        </div>

        <div className="gather-row mx-auto mt-12 w-full max-w-6xl px-5 sm:px-8">
          {PORTRAITS.map((index) => (
            <Portrait key={index} index={index} className="shadow-xl" />
          ))}
        </div>

        <div className="gather-outro mt-10 px-5 text-center">
          <h2 className="font-display text-ink mx-auto max-w-[18ch] text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl md:max-w-none">
            Elige con quién quieres conversar
          </h2>
          <Link
            href="/mentors"
            className="text-brand-700 mt-3 inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4"
          >
            Ver mentoras sin crear cuenta
          </Link>
        </div>
      </div>
    </section>
  );
}
