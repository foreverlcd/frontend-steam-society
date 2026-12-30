import Image from "next/image";

/** The group photo opens as it enters, with the reason we exist over it. */
export function GroupReveal() {
  return (
    <section
      aria-labelledby="por-que"
      className="mx-auto w-full max-w-[90rem] px-3 py-10 sm:px-6"
    >
      <div className="reveal bg-ink relative grid overflow-hidden rounded-[2rem] lg:grid-cols-[1.35fr_1fr]">
        <Image
          src="/landing/grupo.webp"
          alt="Seis mujeres del proyecto, juntas y sonriendo, con las banderas del Perú y del Cusco detrás"
          width={1080}
          height={790}
          unoptimized
          className="h-full w-full object-cover"
        />
        <div className="flex flex-col justify-center p-7 text-white sm:p-12">
          <h2
            id="por-que"
            className="font-display text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl"
          >
            Es difícil ser lo que no ves
          </h2>
          <p className="mt-5 text-base leading-7 text-white/85 sm:text-lg">
            En el mundo, solo el 35 % de quienes estudian carreras STEM en la
            educación superior son mujeres. Conocer a una que ya está ahí cambia
            la pregunta de «¿podré?» a «¿por dónde empiezo?».
          </p>
          <p className="mt-4 text-sm text-white/70">
            Fuente:{" "}
            <a
              href="https://unesdoc.unesco.org/ark:/48223/pf0000253479"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              UNESCO, 2017
            </a>
          </p>
        </div>
        <div
          aria-hidden="true"
          className="textile weave h-6 lg:col-span-2 lg:h-12"
        />
      </div>
    </section>
  );
}
