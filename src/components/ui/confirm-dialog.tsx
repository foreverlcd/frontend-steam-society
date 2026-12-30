"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";

/** Asks before doing something that is hard to undo. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Volver",
  variant = "danger",
  reasonLabel,
  busy = false,
  onConfirm,
  onClose,
}: {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: ButtonVariant;
  /** Shows an optional text box with this label. */
  reasonLabel?: string;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="bg-surface text-ink m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-xl backdrop:bg-black/40"
    >
      <div className="space-y-4 p-5">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {description ? (
          <p className="text-muted text-sm leading-6">{description}</p>
        ) : null}
        {reasonLabel ? (
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">{reasonLabel}</span>
            <textarea
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="border-line focus-visible:ring-brand-500 w-full rounded-xl border px-3 py-2 text-base focus-visible:ring-2 focus-visible:outline-none sm:text-sm"
            />
          </label>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant={variant}
            loading={busy}
            onClick={() => onConfirm(reason.trim())}
          >
            {confirmLabel}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
