"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ScheduleTabs } from "@/components/dashboard/schedule-tabs";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  archiveOffering,
  createOffering,
  listOfferings,
  updateOffering,
  type Offering,
} from "@/lib/api/scheduling";
import { useAuth } from "@/lib/auth/auth-context";
import { formatPrice } from "@/lib/catalog/format";

type Status = "loading" | "ready" | "error";

interface OfferingForm {
  title: string;
  description: string;
  durationMinutes: string;
  isFree: boolean;
  price: string;
  currency: string;
}

const EMPTY_FORM: OfferingForm = {
  title: "",
  description: "",
  durationMinutes: "60",
  isFree: true,
  price: "",
  currency: "PEN",
};

export function OfferingsView() {
  const { refresh } = useAuth();
  const [items, setItems] = useState<Offering[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<OfferingForm>(EMPTY_FORM);
  const [editing, setEditing] = useState<Offering | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [creating, setCreating] = useState(false);
  const [hiding, setHiding] = useState<Offering | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    void listOfferings(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }

        setItems(response.items);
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
  }, [refresh]);

  // The form opens below the list: take the person there.
  useEffect(() => {
    if (editing || creating) formRef.current?.querySelector("input")?.focus();
  }, [editing, creating]);

  async function reload() {
    setStatus("loading");
    setError(null);

    try {
      const response = await listOfferings();
      setItems(response.items);
      setStatus("ready");
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
        return;
      }

      setError(getErrorMessage(caught));
      setStatus("error");
    }
  }

  function startEdit(offering: Offering) {
    setEditing(offering);
    setForm({
      title: offering.title,
      description: offering.description ?? "",
      durationMinutes: String(offering.durationMinutes),
      isFree: offering.isFree,
      price: offering.isFree ? "" : (offering.priceMinor / 100).toFixed(2),
      currency: offering.currency,
    });
    setFormError(null);
    setNotice(null);
  }

  function resetForm() {
    setEditing(null);
    setCreating(false);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    setNotice(null);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      durationMinutes: Number(form.durationMinutes),
      isFree: form.isFree,
      ...(form.isFree
        ? { priceMinor: 0 }
        : {
            priceMinor: Math.round(Number(form.price) * 100),
            currency: form.currency.toUpperCase(),
          }),
    };

    try {
      if (editing) {
        await updateOffering(editing.id, payload);
        setNotice("Charla actualizada.");
      } else {
        await createOffering(payload);
        setNotice("Charla creada.");
      }

      resetForm();
      await reload();
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setFormError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(offering: Offering) {
    setBusyId(offering.id);
    setError(null);

    try {
      await archiveOffering(offering.id);
      setNotice("La charla ya no se muestra.");
      await reload();
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setError(getErrorMessage(caught));
    } finally {
      setBusyId(null);
      setHiding(null);
    }
  }

  const showForm =
    creating ||
    editing !== null ||
    (status === "ready" && !items.some(({ active }) => active));

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight">
        Mis horarios
      </h1>
      <ScheduleTabs current="sessions" />
      <p className="text-muted mt-4 text-base leading-7">
        Es lo que las chicas eligen al pedirte una sesión. Con una basta.
      </p>

      {notice ? (
        <Alert tone="success" className="mt-6">
          {notice}
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="error" className="mt-6">
          {error}
        </Alert>
      ) : null}

      <div className="mt-6 grid gap-6">
        <section>
          <h2 className="text-ink text-lg font-semibold">Tus charlas</h2>

          {status === "loading" ? (
            <div className="text-muted mt-4 flex items-center gap-3 text-sm">
              <Spinner className="size-4" />
              <span>Cargando charlas…</span>
            </div>
          ) : null}

          {status === "error" ? (
            <Alert tone="error" className="mt-4">
              {error ?? "No pudimos cargar tus charlas."}
            </Alert>
          ) : null}

          {status === "ready" && items.length === 0 ? (
            <p className="border-line text-muted mt-4 rounded-2xl border border-dashed px-5 py-8 text-sm">
              Aún no tienes charlas. Crea la primera para que puedan elegirte.
            </p>
          ) : null}

          <ul className="mt-4 space-y-3">
            {items.map((offering) => (
              <li
                key={offering.id}
                className="border-line rounded-2xl border bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-ink text-base font-semibold">
                      {offering.title}
                    </h3>
                    <p className="text-muted mt-1 text-sm">
                      {offering.description ?? "Sin descripción."}
                    </p>
                  </div>
                  <Badge tone={offering.active ? "success" : "neutral"}>
                    {offering.active ? "Visible" : "Oculta"}
                  </Badge>
                </div>

                <p className="text-muted mt-3 text-xs">
                  {offering.type === "group" ? "Grupal" : "Uno a uno"} ·{" "}
                  {offering.durationMinutes} min · {formatPrice(offering)}
                </p>

                {offering.active ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => startEdit(offering)}
                    >
                      Editar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      loading={busyId === offering.id}
                      onClick={() => setHiding(offering)}
                    >
                      Dejar de mostrar
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        {showForm ? (
          <section className="border-line h-fit rounded-3xl border bg-white p-6 shadow-sm">
            <h2 className="text-ink text-lg font-semibold">
              {editing ? "Editar charla" : "Nueva charla"}
            </h2>

            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className="mt-4 space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="offering-title"
                  className="text-ink block text-sm font-medium"
                >
                  Título
                </label>
                <Input
                  id="offering-title"
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Conversemos sobre tu carrera"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="offering-description"
                  className="text-ink block text-sm font-medium"
                >
                  Descripción
                </label>
                <textarea
                  id="offering-description"
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  className="border-line text-ink focus:border-brand-500 focus:ring-brand-500/10 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm shadow-sm transition outline-none focus:ring-4"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="offering-duration"
                    className="text-ink block text-sm font-medium"
                  >
                    Duración (min)
                  </label>
                  <Input
                    id="offering-duration"
                    type="number"
                    min={15}
                    max={240}
                    step={15}
                    required
                    value={form.durationMinutes}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        durationMinutes: event.target.value,
                      }))
                    }
                  />
                </div>

                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isFree}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        isFree: event.target.checked,
                      }))
                    }
                    className="text-brand-600 focus:ring-brand-500 size-4 rounded border"
                  />
                  <span className="text-ink font-medium">Gratuita</span>
                </label>
              </div>

              {!form.isFree ? (
                <div className="grid grid-cols-[1fr_auto] gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="offering-price"
                      className="text-ink block text-sm font-medium"
                    >
                      Precio
                    </label>
                    <Input
                      id="offering-price"
                      type="number"
                      min={0.01}
                      step="0.01"
                      required
                      value={form.price}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          price: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="offering-currency"
                      className="text-ink block text-sm font-medium"
                    >
                      Moneda
                    </label>
                    <Input
                      id="offering-currency"
                      required
                      maxLength={3}
                      value={form.currency}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          currency: event.target.value.toUpperCase(),
                        }))
                      }
                    />
                  </div>
                </div>
              ) : null}

              {formError ? <Alert tone="error">{formError}</Alert> : null}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={saving}>
                  {editing ? "Guardar cambios" : "Crear charla"}
                </Button>
                {editing || creating ? (
                  <Button type="button" variant="secondary" onClick={resetForm}>
                    Cancelar
                  </Button>
                ) : null}
              </div>
            </form>
          </section>
        ) : status === "ready" ? (
          <Button
            type="button"
            variant="secondary"
            className="w-fit"
            onClick={() => setCreating(true)}
          >
            Agregar otra charla
          </Button>
        ) : null}
      </div>

      {hiding ? (
        <ConfirmDialog
          title={`¿Dejar de mostrar "${hiding.title}"?`}
          description="Nadie podrá pedirla desde ahora. Las sesiones que ya aceptaste siguen en pie."
          confirmLabel="Dejar de mostrar"
          busy={busyId === hiding.id}
          onConfirm={() => void handleArchive(hiding)}
          onClose={() => setHiding(null)}
        />
      ) : null}
    </div>
  );
}
