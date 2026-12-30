"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmEmailActions } from "@/components/auth/confirm-email-actions";
import { MentorAvatar } from "@/components/catalog/mentor-avatar";
import { ReportDialog } from "@/components/safety/report-dialog";
import { createBooking, type Booking } from "@/lib/api/bookings";
import { BookingTimeline } from "@/components/bookings/booking-timeline";
import {
  getMentor,
  type CatalogMentor,
  type CatalogOffering,
} from "@/lib/api/catalog";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { getProfile, type MenteeProfile } from "@/lib/api/profiles";
import { getMentorSlots, type Slot } from "@/lib/api/scheduling";
import { useAuth } from "@/lib/auth/auth-context";
import {
  countryName,
  formatAreas,
  formatClock,
  formatDayHeading,
  formatLanguages,
  formatPrice,
  formatSessionDate,
  mentorDisplayName,
} from "@/lib/catalog/format";

type LoadStatus = "loading" | "ready" | "error";
type SlotsStatus = "idle" | "loading" | "ready" | "error";

const DAYS_PAGE_SIZE = 5;

function toDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);

  return next;
}

function dateInputToIso(value: string, endOfDay = false): string {
  const suffix = endOfDay ? "T23:59:59" : "T00:00:00";

  return new Date(`${value}${suffix}`).toISOString();
}

function groupSlotsByDay(slots: Slot[]): Array<[string, Slot[]]> {
  const groups = new Map<string, Slot[]>();

  for (const slot of slots) {
    const day = slot.localStart.slice(0, 10);
    const group = groups.get(day);

    if (group) {
      group.push(slot);
    } else {
      groups.set(day, [slot]);
    }
  }

  return [...groups.entries()];
}

const MESSAGE_MAX_LENGTH = 2000;

const MESSAGE_IDEAS = [
  "Todavía no sé qué estudiar y quiero ideas.",
  "¿Cómo es un día normal en tu trabajo?",
  "¿Qué me recomiendas estudiar para llegar a tu área?",
  "Me gustaría que revisemos juntas un proyecto o tarea.",
  "¿Qué te habría gustado saber cuando empezaste?",
];

function withIdea(message: string, idea: string): string {
  return [message.trim(), idea].filter(Boolean).join("\n");
}

export function MentorDetailView({ mentorId }: { mentorId: string }) {
  const { user, refresh } = useAuth();
  const today = useMemo(() => new Date(), []);
  const [mentor, setMentor] = useState<CatalogMentor | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string | null>(
    null,
  );
  const [fromDate, setFromDate] = useState(() => toDateInput(today));
  const [toDate, setToDate] = useState(() => toDateInput(addDays(today, 14)));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsStatus, setSlotsStatus] = useState<SlotsStatus>("loading");
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [visibleDays, setVisibleDays] = useState(DAYS_PAGE_SIZE);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const bookingRef = useRef<HTMLElement>(null);
  const [message, setMessage] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [menteeProfile, setMenteeProfile] = useState<MenteeProfile | null>(
    null,
  );
  const [profileStatus, setProfileStatus] = useState<"loading" | "ready">(
    "loading",
  );

  // Next keeps this page alive after leaving it: start clean next time.
  useEffect(
    () => () => {
      setBooking(null);
      setSelectedSlot(null);
      setMessage("");
    },
    [],
  );

  const selectedOffering = useMemo(
    () =>
      mentor?.offerings.find(
        (offering) => offering.id === selectedOfferingId,
      ) ?? null,
    [mentor, selectedOfferingId],
  );

  useEffect(() => {
    const controller = new AbortController();

    void getMentor(mentorId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return;
        }

        setMentor(data);
        setSelectedOfferingId(
          (current) =>
            current ??
            // A free session first, so a paid one is always a choice.
            data.offerings.find(
              (offering) => isBookable(offering) && offering.isFree,
            )?.id ??
            data.offerings.find((offering) => isBookable(offering))?.id ??
            null,
        );
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        setError(getErrorMessage(caught, "No encontramos a esa mentora."));
        setStatus("error");
      });

    return () => controller.abort();
  }, [mentorId]);

  useEffect(() => {
    if (!user || user.role !== "mentee") {
      return;
    }

    const controller = new AbortController();

    void getProfile(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return;
        }

        setMenteeProfile(
          data.role === "mentee"
            ? (data.profile as MenteeProfile | null)
            : null,
        );
        setProfileStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        if (isUnauthorized(caught)) {
          void refresh();
        }

        setProfileStatus("ready");
      });

    return () => controller.abort();
  }, [refresh, user]);

  useEffect(() => {
    if (!selectedOfferingId || !fromDate || !toDate) {
      return;
    }

    const controller = new AbortController();

    void getMentorSlots(
      mentorId,
      {
        offeringId: selectedOfferingId,
        from: dateInputToIso(fromDate),
        to: dateInputToIso(toDate, true),
      },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }

        setSlots(response.slots);
        setSlotsStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        setSlots([]);
        setSlotsError(
          getErrorMessage(caught, "No pudimos cargar los horarios."),
        );
        setSlotsStatus("error");
      });

    return () => controller.abort();
  }, [fromDate, mentorId, selectedOfferingId, toDate]);

  function selectOffering(id: string) {
    setSelectedOfferingId(id);
    setVisibleDays(DAYS_PAGE_SIZE);
    setSlotsStatus("loading");
    setSlotsError(null);
    setSelectedSlot(null);
  }

  function handleFromDateChange(value: string) {
    setFromDate(value);
    setVisibleDays(DAYS_PAGE_SIZE);
    setSlotsStatus("loading");
    setSlotsError(null);
    setSelectedSlot(null);
  }

  function handleToDateChange(value: string) {
    setToDate(value);
    setVisibleDays(DAYS_PAGE_SIZE);
    setSlotsStatus("loading");
    setSlotsError(null);
    setSelectedSlot(null);
  }

  /** Swaps the hours for the request form, or back, and shows the change. */
  function chooseSlot(startsAt: string | null) {
    setSelectedSlot(startsAt);
    setBookingError(null);
    requestAnimationFrame(() =>
      bookingRef.current?.scrollIntoView?.({ block: "start" }),
    );
  }

  async function handleBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedOffering || !selectedSlot) {
      setBookingError("Elige un horario.");
      return;
    }

    setSubmitting(true);
    setBookingError(null);

    try {
      const created = await createBooking({
        offeringId: selectedOffering.id,
        startsAt: selectedSlot,
        message: message.trim() || null,
      });

      setBooking(created);
      window.scrollTo?.(0, 0);
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setBookingError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="mx-auto w-full max-w-5xl px-5 py-12 sm:px-8">
        <div className="text-muted flex items-center gap-3 text-sm">
          <Spinner className="size-4" />
          <span>Cargando perfil de la mentora…</span>
        </div>
      </div>
    );
  }

  if (status === "error" || !mentor) {
    return (
      <div className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8">
        <Alert tone="error">{error ?? "No encontramos a esa mentora."}</Alert>
        <Link
          href="/mentors"
          className={buttonClassName({
            variant: "secondary",
            className: "mt-4",
          })}
        >
          Volver a las mentoras
        </Link>
      </div>
    );
  }

  if (booking) {
    return (
      <div className="mx-auto w-full max-w-xl px-5 py-10 sm:px-8">
        <h1 className="text-ink text-3xl font-semibold tracking-tight">
          ¡Listo! Tu solicitud fue enviada
        </h1>
        <p className="text-ink mt-4 text-lg font-medium">
          Con {mentorDisplayName(mentor)}
          <span className="block">
            {selectedSlot ? formatSessionDate(selectedSlot) : null}
          </span>
        </p>
        <p className="text-muted mt-4 text-base leading-7">
          Ahora la mentora debe aceptarla. Te avisaremos por correo cuando
          responda. También lo verás en Sesiones, donde aparecerá el botón para
          entrar a la videollamada.
        </p>
        <BookingTimeline
          status={booking.status}
          expiresAt={booking.expiresAt}
          className="mt-6"
        />
        <Link
          href="/dashboard/bookings"
          className={buttonClassName({ size: "lg", className: "mt-8 w-full" })}
        >
          Ver mis sesiones
        </Link>
      </div>
    );
  }

  const canBook =
    user?.role === "mentee" && profileStatus === "ready" && menteeProfile;
  const groups = groupSlotsByDay(slots);
  const onlyOffering =
    mentor.offerings.length === 1 && isBookable(mentor.offerings[0]);
  const choosingSlot = !selectedSlot;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <Link
        href="/mentors"
        className="text-muted hover:text-ink text-sm font-medium"
      >
        ← Volver a las mentoras
      </Link>

      <header className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="border-line rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-4">
            <MentorAvatar
              name={mentorDisplayName(mentor)}
              area={mentor.areas[0]?.name}
              className="sm:size-24 sm:text-3xl"
            />
            <div className="min-w-0">
              <h1 className="text-ink text-2xl font-semibold tracking-tight sm:text-3xl">
                {mentorDisplayName(mentor)}
              </h1>
              <p className="text-brand-700 mt-1 text-base font-semibold">
                {mentor.headline ?? "Mentora STEAM"}
              </p>
            </div>
          </div>
          <p className="text-muted mt-4 max-w-2xl text-base leading-7 whitespace-pre-line">
            {mentor.bio ?? "Esta mentora todavía no escribió su presentación."}
          </p>
        </div>

        <aside className="border-line h-fit rounded-2xl border bg-white p-5 shadow-sm">
          <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-1">
            <div>
              <dt className="text-muted text-xs font-medium">Áreas</dt>
              <dd className="text-ink mt-1">{formatAreas(mentor)}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium">Idiomas</dt>
              <dd className="text-ink mt-1">{formatLanguages(mentor)}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium">Ubicación</dt>
              <dd className="text-ink mt-1">
                {[mentor.city, countryName(mentor.country)]
                  .filter(Boolean)
                  .join(", ") || "Sin completar"}
              </dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium">Experiencia</dt>
              <dd className="text-ink mt-1">
                {mentor.yearsExperience === null
                  ? "Sin completar"
                  : `${mentor.yearsExperience} años`}
              </dd>
            </div>
          </dl>
          {user && user.role !== "admin" && user.id !== mentor.userId ? (
            <button
              type="button"
              onClick={() => setReporting(true)}
              className="text-muted hover:text-danger-700 mt-4 text-xs font-medium underline"
            >
              Reportar o bloquear
            </button>
          ) : null}
        </aside>
        {reporting ? (
          <ReportDialog
            person={{ id: mentor.userId, name: mentorDisplayName(mentor) }}
            onClose={() => setReporting(false)}
          />
        ) : null}
      </header>

      {onlyOffering ? null : (
        <section className="mt-10">
          <h2 className="text-ink text-xl font-semibold tracking-tight">
            ¿Sobre qué quieres conversar?
          </h2>
          {mentor.offerings.length === 0 ? (
            <p className="border-line text-muted mt-4 rounded-2xl border border-dashed px-5 py-8 text-sm">
              Esta mentora todavía no abrió sus horarios. Prueba con otra.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {mentor.offerings.map((offering) => (
                <OfferingCard
                  key={offering.id}
                  offering={offering}
                  selected={offering.id === selectedOfferingId}
                  onSelect={() => {
                    if (isBookable(offering)) {
                      selectOffering(offering.id);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {selectedOffering ? (
        <section
          ref={bookingRef}
          className="border-line mt-6 scroll-mt-20 rounded-2xl border bg-white p-5 shadow-sm sm:p-6"
        >
          <div>
            <h2 className="text-ink text-xl font-semibold tracking-tight">
              {choosingSlot ? "Elige un horario" : "Pide tu sesión"}
            </h2>
            <p className="text-muted mt-1 text-sm">
              {selectedOffering.title} · {selectedOffering.durationMinutes} min
              · {formatPrice(selectedOffering)}
            </p>
          </div>

          {!user ? (
            <Alert tone="info" className="mt-4">
              <p>Para pedir una sesión crea tu cuenta. Es gratis.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/register?role=mentee"
                  className={buttonClassName({ size: "sm" })}
                >
                  Crear cuenta
                </Link>
                <Link
                  href="/login"
                  className={buttonClassName({
                    size: "sm",
                    variant: "secondary",
                  })}
                >
                  Iniciar sesión
                </Link>
              </div>
            </Alert>
          ) : null}

          {choosingSlot ? (
            <>
              {slotsStatus === "loading" ? (
                <div className="text-muted mt-6 flex items-center gap-3 text-sm">
                  <Spinner className="size-4" />
                  <span>Buscando horarios disponibles…</span>
                </div>
              ) : null}

              {slotsStatus === "error" ? (
                <Alert tone="error" className="mt-6">
                  {slotsError ?? "No pudimos cargar los horarios."}
                </Alert>
              ) : null}

              {slotsStatus === "ready" && slots.length === 0 ? (
                <p className="border-line text-muted mt-6 rounded-2xl border border-dashed px-5 py-8 text-sm">
                  No tiene horarios libres en estas fechas. Prueba con otras
                  fechas o con otra mentora.
                </p>
              ) : null}

              {slotsStatus === "ready" && groups.length > 0 ? (
                <div className="mt-6 space-y-5">
                  {groups.slice(0, visibleDays).map(([day, daySlots]) => (
                    <div key={day}>
                      <h3 className="text-ink text-sm font-semibold">
                        {formatDayHeading(day)}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {daySlots.map((slot) => (
                          <button
                            key={slot.startsAt}
                            type="button"
                            onClick={() => chooseSlot(slot.startsAt)}
                            disabled={!canBook}
                            className="border-brand-300 text-brand-800 hover:border-brand-600 hover:bg-brand-50 focus-visible:ring-brand-500 min-h-12 rounded-xl border bg-white px-4 py-2 text-base font-semibold transition focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
                          >
                            {formatClock(slot.localStart.slice(11, 16))}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {groups.length > visibleDays ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setVisibleDays((n) => n + DAYS_PAGE_SIZE)}
                    >
                      Ver más días
                    </Button>
                  ) : null}
                </div>
              ) : null}

              <details className="mt-4">
                <summary className="text-brand-700 flex min-h-11 w-fit cursor-pointer items-center text-sm font-semibold">
                  Buscar en otras fechas
                </summary>
                <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
                  <label className="space-y-1.5">
                    <span className="text-ink text-xs font-medium">Desde</span>
                    <Input
                      type="date"
                      value={fromDate}
                      min={toDateInput(today)}
                      onChange={(event) =>
                        handleFromDateChange(event.target.value)
                      }
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-ink text-xs font-medium">Hasta</span>
                    <Input
                      type="date"
                      value={toDate}
                      min={fromDate}
                      onChange={(event) =>
                        handleToDateChange(event.target.value)
                      }
                    />
                  </label>
                </div>
              </details>
            </>
          ) : null}

          <div className="mt-6">
            {user && user.role !== "mentee" ? (
              <Alert tone="info">
                Solo las cuentas de quienes buscan mentora pueden pedir
                sesiones.
              </Alert>
            ) : null}

            {user?.role === "mentee" && profileStatus === "loading" ? (
              <div className="text-muted flex items-center gap-3 text-sm">
                <Spinner className="size-4" />
                <span>Un momento…</span>
              </div>
            ) : null}

            {user?.role === "mentee" &&
            profileStatus === "ready" &&
            !menteeProfile ? (
              <Alert tone="info">
                Antes de pedir una sesión, responde unas preguntas cortas.{" "}
                <Link href="/onboarding" className="font-semibold underline">
                  Responder ahora
                </Link>
                .
              </Alert>
            ) : null}

            {canBook && !choosingSlot && user.emailVerified === false ? (
              <div className="space-y-4">
                <p className="text-brand-800 text-base font-semibold">
                  {formatSessionDate(selectedSlot)}
                </p>
                <p className="text-ink text-base leading-7">
                  Antes de pedirla, confirma tu correo. Te enviamos un mensaje a{" "}
                  {user.email}: ábrelo, toca el enlace y vuelve aquí.
                </p>
                <ConfirmEmailActions />
              </div>
            ) : null}

            {canBook && !choosingSlot && user.emailVerified !== false ? (
              <form onSubmit={handleBooking} className="space-y-4">
                <div className="bg-brand-50 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2">
                  <p className="text-brand-800 text-base font-semibold">
                    {selectedSlot ? formatSessionDate(selectedSlot) : null}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => chooseSlot(null)}
                  >
                    Cambiar hora
                  </Button>
                </div>

                {!selectedOffering.isFree ? (
                  <Alert tone="info">
                    Esta sesión es de pago y el pago en línea todavía no está
                    disponible. Quedará pendiente de pago.
                  </Alert>
                ) : null}

                <div className="space-y-1.5">
                  <label
                    htmlFor="booking-message"
                    className="text-ink block text-sm font-medium"
                  >
                    ¿De qué quieres conversar? (opcional)
                  </label>
                  <textarea
                    id="booking-message"
                    value={message}
                    maxLength={MESSAGE_MAX_LENGTH}
                    rows={4}
                    onChange={(event) => setMessage(event.target.value)}
                    className="border-line text-ink placeholder:text-muted/70 focus:border-brand-500 focus:ring-brand-500/10 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm shadow-sm transition outline-none focus:ring-4"
                    placeholder="Cuéntale qué te gustaría trabajar en la sesión."
                  />
                  <p id="booking-ideas" className="text-muted text-sm">
                    ¿No sabes qué escribir? Toca una idea para agregarla:
                  </p>
                  <div
                    role="group"
                    aria-labelledby="booking-ideas"
                    className="flex flex-wrap gap-2"
                  >
                    {MESSAGE_IDEAS.map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        disabled={
                          message.includes(idea) ||
                          withIdea(message, idea).length > MESSAGE_MAX_LENGTH
                        }
                        onClick={() =>
                          setMessage((current) => withIdea(current, idea))
                        }
                        className="border-line text-ink hover:border-brand-300 hover:bg-brand-50 focus-visible:ring-brand-500 min-h-11 rounded-xl border bg-white px-3 py-2 text-left text-sm transition focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                </div>

                {bookingError ? (
                  <Alert tone="error">{bookingError}</Alert>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  loading={submitting}
                >
                  Pedir la sesión
                </Button>
              </form>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function OfferingCard({
  offering,
  selected,
  onSelect,
}: {
  offering: CatalogOffering;
  selected: boolean;
  onSelect: () => void;
}) {
  const bookable = isBookable(offering);

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={!bookable}
      aria-pressed={selected}
      className={
        selected
          ? "border-brand-500 bg-brand-50 ring-brand-500/20 rounded-2xl border p-5 text-left ring-2"
          : "border-line hover:border-brand-300 rounded-2xl border bg-white p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-60"
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-ink text-base font-semibold">{offering.title}</h3>
          <p className="text-muted mt-1 text-sm">
            {offering.description ?? "Sesión de mentoría."}
          </p>
        </div>
        <Badge tone={offering.isFree ? "success" : "brand"}>
          {formatPrice(offering)}
        </Badge>
      </div>
      <p className="text-muted mt-3 text-xs">
        {offering.type === "group" ? "Grupal" : "Uno a uno"} ·{" "}
        {offering.durationMinutes} min
        {offering.type === "group" ? ` · ${offering.capacity} cupos` : ""}
      </p>
      {!bookable ? (
        <p className="text-muted mt-2 text-xs font-medium">
          La reserva grupal aún no está disponible.
        </p>
      ) : null}
    </button>
  );
}

function isBookable(offering: CatalogOffering): boolean {
  return offering.type === "one_to_one" && offering.capacity === 1;
}
