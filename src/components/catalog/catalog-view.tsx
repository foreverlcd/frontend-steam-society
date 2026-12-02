"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getRecommendations,
  listMentors,
  type CatalogMentor,
} from "@/lib/api/catalog";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { getPaymentsConfig } from "@/lib/api/payments";
import { getOnboarding, type OnboardingData } from "@/lib/api/onboarding";
import { useAuth } from "@/lib/auth/auth-context";
import {
  COUNTRY_OPTIONS,
  areaToneIndex,
  formatPrice,
  initials,
  mentorDisplayName,
} from "@/lib/catalog/format";
import { cn } from "@/lib/cn";

interface Filters {
  q: string;
  areaId: string;
  language: string;
  country: string;
  isFree: boolean;
  maxPrice: string;
}

const EMPTY_FILTERS: Filters = {
  q: "",
  areaId: "",
  language: "",
  country: "",
  isFree: false,
  maxPrice: "",
};

const SEARCH_DEBOUNCE_MS = 400;
const MAX_AREA_CHIPS = 2;

// Static class names so Tailwind can see them (tokens: --color-area-N).
const AREA_TONES = [
  "bg-area-1 text-area-1-ink",
  "bg-area-2 text-area-2-ink",
  "bg-area-3 text-area-3-ink",
  "bg-area-4 text-area-4-ink",
  "bg-area-5 text-area-5-ink",
];

const SELECT_CLASS =
  "border-line text-ink focus:border-brand-500 focus:ring-brand-500/10 min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm shadow-sm transition outline-none focus:ring-4";

function toneClass(name: string): string {
  return AREA_TONES[areaToneIndex(name) - 1];
}

type LoadStatus = "loading" | "ready" | "error";

export function CatalogView() {
  const { user, refresh } = useAuth();
  const [qDraft, setQDraft] = useState("");
  const [showPrices, setShowPrices] = useState(false);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [items, setItems] = useState<CatalogMentor[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [options, setOptions] = useState<OnboardingData["options"] | null>(
    null,
  );
  const [recommendationCount, setRecommendationCount] = useState<number | null>(
    null,
  );

  useEffect(() => {
    const controller = new AbortController();

    // Prices stay hidden until the API confirms payments are enabled.
    void getPaymentsConfig(controller.signal)
      .then((config) => {
        if (!controller.signal.aborted) {
          setShowPrices(config.enabled);
        }
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  // Text search is applied after a short pause (or on Enter).
  useEffect(() => {
    if (qDraft === filters.q) {
      return;
    }

    const timer = setTimeout(() => {
      setFilters((current) => ({ ...current, q: qDraft }));
      setStatus("loading");
      setError(null);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [qDraft, filters.q]);

  useEffect(() => {
    if (!user) {
      return;
    }

    const controller = new AbortController();

    void getOnboarding(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setOptions(data.options);
        }
      })
      .catch(() => undefined);

    if (user.role === "mentee") {
      void getRecommendations(3, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) {
            setRecommendationCount(data.items.length);
          }
        })
        .catch(() => undefined);
    }

    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();

    void listMentors(toQuery(filters), controller.signal)
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }

        setItems(response.items);
        setNextCursor(response.nextCursor);
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }

        setError(getErrorMessage(caught));
        setStatus("error");
      });

    return () => controller.abort();
  }, [filters, refresh]);

  const rootAreas = (options?.areas ?? []).filter(
    (area) => area.parentId === null,
  );
  const hasActiveFilters =
    qDraft !== "" ||
    filters.areaId !== "" ||
    filters.language !== "" ||
    filters.country !== "" ||
    filters.isFree ||
    filters.maxPrice !== "";

  function applyFilters(next: Filters) {
    setFilters(next);
    setStatus("loading");
    setError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters({ ...filters, q: qDraft });
  }

  function handleReset() {
    setQDraft("");
    applyFilters(EMPTY_FILTERS);
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) {
      return;
    }

    setLoadingMore(true);
    setError(null);

    try {
      const response = await listMentors({
        ...toQuery(filters),
        cursor: nextCursor,
      });

      setItems((current) => {
        const known = new Set(current.map((mentor) => mentor.userId));

        return [
          ...current,
          ...response.items.filter((mentor) => !known.has(mentor.userId)),
        ];
      });
      setNextCursor(response.nextCursor);
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      } else {
        setError(getErrorMessage(caught));
      }
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
      <header className="max-w-3xl">
        <p className="text-brand-700 text-xs font-semibold tracking-[0.18em] uppercase">
          Catálogo
        </p>
        <h1 className="text-ink mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Encuentra a tu mentora
        </h1>
        <p className="text-muted mt-3 text-sm leading-6">
          Explora mentoras aprobadas por Steam Society, filtra por área, idioma
          o país y abre su perfil para ver horarios.
        </p>
        {recommendationCount !== null && recommendationCount > 0 ? (
          <p className="text-brand-700 mt-3 text-sm font-medium">
            Tenemos {recommendationCount} recomendaciones para ti en tu panel.
          </p>
        ) : null}
      </header>

      <form
        onSubmit={handleSubmit}
        className="border-line mt-8 space-y-4 rounded-3xl border bg-white p-4 shadow-sm sm:p-5"
      >
        <label className="block space-y-1.5">
          <span className="text-ink text-sm font-medium">Buscar</span>
          <Input
            type="search"
            value={qDraft}
            onChange={(event) => setQDraft(event.target.value)}
            placeholder="Datos, robótica, liderazgo…"
          />
        </label>

        {rootAreas.length > 0 ? (
          <div role="group" aria-label="Áreas" className="space-y-1.5">
            <span className="text-ink text-sm font-medium">Área</span>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {[{ id: "", name: "Todas" }, ...rootAreas].map((area) => {
                const selected = filters.areaId === area.id;

                return (
                  <button
                    key={area.id || "all"}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      applyFilters({ ...filters, areaId: area.id })
                    }
                    className={cn(
                      "focus-visible:ring-brand-500/40 min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition outline-none focus-visible:ring-4",
                      selected
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-line text-ink hover:bg-canvas bg-white",
                    )}
                  >
                    {area.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {options ? (
            <label className="space-y-1.5">
              <span className="text-ink text-sm font-medium">Idioma</span>
              <select
                value={filters.language}
                onChange={(event) =>
                  applyFilters({ ...filters, language: event.target.value })
                }
                className={SELECT_CLASS}
              >
                <option value="">Todos</option>
                {options.languages.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="space-y-1.5">
            <span className="text-ink text-sm font-medium">País</span>
            <select
              value={filters.country}
              onChange={(event) =>
                applyFilters({ ...filters, country: event.target.value })
              }
              className={SELECT_CLASS}
            >
              <option value="">Todos</option>
              {COUNTRY_OPTIONS.map((country) => (
                <option key={country.value} value={country.value}>
                  {country.label}
                </option>
              ))}
            </select>
          </label>

          {showPrices ? (
            <>
              <label className="space-y-1.5">
                <span className="text-ink text-sm font-medium">
                  Precio máximo (S/)
                </span>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={filters.maxPrice}
                  onChange={(event) =>
                    applyFilters({ ...filters, maxPrice: event.target.value })
                  }
                  placeholder="Sin límite"
                />
              </label>

              <label className="flex min-h-11 items-center gap-2 text-sm sm:pt-6">
                <input
                  type="checkbox"
                  checked={filters.isFree}
                  onChange={(event) =>
                    applyFilters({ ...filters, isFree: event.target.checked })
                  }
                  className="text-brand-600 focus:ring-brand-500 size-4 rounded border"
                />
                <span className="text-ink font-medium">Solo gratuitas</span>
              </label>
            </>
          ) : null}
        </div>

        {hasActiveFilters ? (
          <Button
            type="button"
            variant="secondary"
            className="min-h-11"
            onClick={handleReset}
          >
            Limpiar filtros
          </Button>
        ) : null}
      </form>

      {status === "error" ? (
        <Alert tone="error" className="mt-6">
          {error ?? "No pudimos cargar el catálogo."}
        </Alert>
      ) : null}

      {status === "loading" ? (
        <p className="text-muted mt-8 text-sm">Cargando mentoras…</p>
      ) : null}

      {status === "ready" && items.length === 0 ? (
        <div className="border-line text-muted mt-8 rounded-3xl border border-dashed px-6 py-12 text-center text-sm">
          <p className="text-ink text-base font-semibold">
            No encontramos mentoras con esos filtros.
          </p>
          <p className="mt-2">
            Prueba con otra búsqueda o limpia los filtros. También puedes
            revisar tus recomendaciones si ya completaste tus intereses.
          </p>
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {items.map((mentor) => {
          const name = mentorDisplayName(mentor);
          const shownAreas = mentor.areas
            .filter((area) => area.parentId === null)
            .concat(mentor.areas.filter((area) => area.parentId !== null))
            .slice(0, MAX_AREA_CHIPS);
          const place = [mentor.city, mentor.country]
            .filter(Boolean)
            .join(", ");

          return (
            <article
              key={mentor.userId}
              className="border-line flex flex-col rounded-3xl border bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-full text-base font-semibold",
                    mentor.areas[0]
                      ? toneClass(mentor.areas[0].name)
                      : "bg-brand-50 text-brand-700",
                  )}
                >
                  {initials(name)}
                </span>
                <div className="min-w-0">
                  <h2 className="text-ink truncate text-lg font-semibold">
                    {name}
                  </h2>
                  <p className="text-muted truncate text-sm">
                    {mentor.headline ?? "Mentora STEAM"}
                  </p>
                </div>
              </div>

              {shownAreas.length > 0 ? (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {shownAreas.map((area) => (
                    <li
                      key={area.id}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold",
                        toneClass(area.name),
                      )}
                    >
                      {area.name}
                    </li>
                  ))}
                </ul>
              ) : null}

              {place ? (
                <p className="text-muted mt-3 text-xs">{place}</p>
              ) : null}

              <ul className="mt-4 space-y-2">
                {mentor.offerings.slice(0, 2).map((offering) => (
                  <li
                    key={offering.id}
                    className="bg-canvas flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl px-3 py-2 text-sm"
                  >
                    <span className="text-ink font-medium">
                      {offering.title}
                    </span>
                    <span className="text-muted text-xs">
                      {offering.durationMinutes} min
                      {showPrices ? ` · ${formatPrice(offering)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                href={`/mentors/${mentor.userId}`}
                className={buttonClassName({
                  variant: "secondary",
                  size: "sm",
                  className: "mt-5 min-h-11 w-full sm:w-fit",
                })}
              >
                Ver perfil y horarios
              </Link>
            </article>
          );
        })}
      </div>

      {nextCursor ? (
        <div className="mt-8 flex justify-center">
          <Button
            type="button"
            variant="secondary"
            loading={loadingMore}
            onClick={() => void handleLoadMore()}
          >
            Cargar más mentoras
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function toQuery(filters: Filters) {
  return {
    q: filters.q.trim() || undefined,
    areaId: filters.areaId || undefined,
    language: filters.language || undefined,
    country: filters.country || undefined,
    isFree: filters.isFree ? true : undefined,
    maxPriceMinor: filters.maxPrice
      ? Math.round(Number(filters.maxPrice) * 100)
      : undefined,
  };
}
