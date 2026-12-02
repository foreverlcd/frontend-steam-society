"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Input } from "./input";

interface PasswordFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "type"
> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
}

/** Password input with a show/hide toggle. Pasting is always allowed. */
export function PasswordField({
  id,
  label,
  hint,
  error,
  className,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-ink block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={className ? `pr-20 ${className}` : "pr-20"}
          {...props}
        />
        <button
          type="button"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
          className="text-brand-700 focus-visible:ring-brand-500 absolute inset-y-0 right-1.5 my-1.5 rounded-lg px-2.5 text-xs font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {hint ? (
        <p id={hintId} className="text-muted text-xs">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-danger-700 text-xs font-medium"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
