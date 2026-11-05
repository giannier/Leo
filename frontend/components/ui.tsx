"use client";

/**
 * The handful of primitives every screen is built from.
 *
 * They exist so the accessibility work happens once. A `<Field>` always has a
 * real `<label for>`, always shows its error *below the input it belongs to*,
 * and always announces that error to a screen reader. Written per screen,
 * one of those three gets forgotten every time.
 *
 * Touch targets are 44px minimum throughout. The people using this are
 * tapping with a thumb, sometimes with flour on their hands.
 */

import { forwardRef, useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { AlertIcon, CheckIcon, EyeIcon, EyeOffIcon, InfoIcon, SpinnerIcon } from "./icons";
import { BrandMark } from "@/components/brand";
import zbotMascot from "@/components/zbot-mascota.webp";
import zentekLogo from "@/components/zentek-logo-color.webp";

function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/* ----------------------------------------------------------------- Button */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-fg hover:bg-accent-hover",
  secondary: "bg-surface text-ink border border-line-strong hover:bg-surface-muted",
  ghost: "text-ink-soft hover:bg-surface-muted",
  danger: "bg-danger text-white hover:brightness-95",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", loading = false, fullWidth = false, children, className, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      // Disabled while in flight, so an impatient double-tap does not submit
      // the form twice - which for a registration means two accounts.
      disabled={loading || rest.disabled}
      aria-busy={loading || undefined}
      className={cx(
        "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4",
        "text-sm font-semibold transition-colors duration-150",
        "disabled:cursor-not-allowed disabled:opacity-50",
        BUTTON_STYLES[variant],
        fullWidth && "w-full",
        className,
      )}
      {...rest}
    >
      {loading ? <SpinnerIcon className="size-4" /> : null}
      {children}
    </button>
  );
});

/* ------------------------------------------------------------------ Field */

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Shown under the input, always. Not a placeholder - a placeholder
   * disappears exactly when the user needs it. */
  hint?: string;
  error?: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, hint, error, id, className, type = "text", required, ...rest },
  ref,
) {
  const generated = useId();
  const inputId = id ?? generated;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [revealed, setRevealed] = useState(false);

  const isPassword = type === "password";
  const inputType = isPassword && revealed ? "text" : type;

  return (
    <div className="flex flex-col gap-1.5">
      {/* The asterisk sits *outside* the label element on purpose. Inside, it
       * becomes part of the field's accessible name - a screen reader
       * announces "Contraseña asterisco", and anything matching on the label
       * has to know about the decoration. `required` on the input is what
       * actually carries the meaning; this is the visual echo of it. */}
      <div className="flex items-baseline gap-1">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {label}
        </label>
        {required ? (
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </div>

      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={inputType}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={cx(hint && hintId, error && errorId) || undefined}
          className={cx(
            "min-h-11 w-full rounded-lg border bg-surface px-3 text-base text-ink",
            "placeholder:text-ink-faint",
            "transition-colors duration-150",
            error ? "border-danger" : "border-line-strong hover:border-ink-faint",
            isPassword && "pr-12",
            className,
          )}
          {...rest}
        />

        {isPassword ? (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            // Not in the tab order of the form's happy path, but reachable.
            className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-ink-faint hover:text-ink"
            aria-label={revealed ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {revealed ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
          </button>
        ) : null}
      </div>

      {hint && !error ? (
        <p id={hintId} className="text-xs text-ink-faint">
          {hint}
        </p>
      ) : null}

      {error ? (
        // `role="alert"` so a screen reader hears it without hunting, and
        // right under the field so a sighted user does not have to.
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs text-danger">
          <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
});

/* ------------------------------------------------------------------ Alert */

type AlertTone = "info" | "success" | "warning" | "danger";

const ALERT_STYLES: Record<AlertTone, { box: string; icon: string }> = {
  info: { box: "bg-info-soft border-info/25 text-ink", icon: "text-info" },
  success: { box: "bg-success-soft border-success/25 text-ink", icon: "text-success" },
  warning: { box: "bg-warning-soft border-warning/30 text-ink", icon: "text-warning" },
  danger: { box: "bg-danger-soft border-danger/25 text-ink", icon: "text-danger" },
};

const ALERT_ICONS: Record<AlertTone, typeof InfoIcon> = {
  info: InfoIcon,
  success: CheckIcon,
  warning: AlertIcon,
  danger: AlertIcon,
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: AlertTone;
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const style = ALERT_STYLES[tone];
  const Icon = ALERT_ICONS[tone];
  return (
    <div
      // Errors are announced; the rest are not, so a page full of info boxes
      // does not talk over the user.
      role={tone === "danger" ? "alert" : "status"}
      className={cx("flex gap-3 rounded-lg border p-3 text-sm", style.box)}
    >
      {/* The icon is what carries the meaning for anyone who cannot see the
       * colour difference. */}
      <Icon className={cx("mt-0.5 size-5 shrink-0", style.icon)} />
      <div className="flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5 text-ink-soft" : "text-ink-soft"}>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------- Card */

export function Card({
  title,
  description,
  children,
  footer,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      {title ? <h2 className="text-lg font-semibold text-ink">{title}</h2> : null}
      {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
      <div className={title || description ? "mt-4" : undefined}>{children}</div>
      {footer ? <div className="mt-5 border-t border-line pt-4">{footer}</div> : null}
    </section>
  );
}

/* ------------------------------------------------------- Auth page shell */

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh grid-cols-1 bg-surface lg:grid-cols-2">
      {/* Brand panel (Zentek360's colours, logo and mascot): large screens only. The words here
          repeat what the form says, so nothing is lost on a phone. */}
      <aside
        className="relative hidden overflow-hidden bg-[linear-gradient(160deg,var(--color-flame)_0%,var(--color-accent)_48%,var(--color-brand)_100%)] px-12 pt-12 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:self-start xl:px-16 xl:pt-16"
      >
        {/* The slanted bars of the logo's «Z», as a quiet backdrop. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-[18%] h-24 w-[70%] -skew-x-[28deg] rounded-3xl bg-white/10" />
          <div className="absolute -right-16 top-[38%] h-24 w-[62%] -skew-x-[28deg] rounded-3xl bg-white/[0.07]" />
          <div className="absolute -left-10 bottom-[16%] h-24 w-[55%] -skew-x-[28deg] rounded-3xl bg-white/[0.06]" />
        </div>

        <div className="relative">
          <p className="font-heading text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
            Bienvenido a Z-BOT
          </p>
          <p className="mt-3 max-w-md text-xl font-semibold leading-snug text-white">
            Tu vendedor con inteligencia artificial en WhatsApp.
          </p>
        </div>

        <div className="relative z-10 -mb-10 flex flex-1 items-end justify-center pt-6">
          <Image
            src={zbotMascot}
            alt="Z-BOT, la mascota de Zentek360, con el pulgar arriba"
            priority
            unoptimized
            className="auth-float h-[min(54vh,600px)] w-auto drop-shadow-[0_22px_26px_rgba(0,0,0,0.28)]"
          />
        </div>

        {/* A white base with a rounded crest: the mascot stands on it, the full-colour logo sits in it. */}
        <div className="relative -mx-12 flex flex-col items-center gap-2 rounded-t-[2.5rem] bg-white px-8 pb-8 pt-14 shadow-[0_-18px_40px_rgba(0,0,0,0.18)] xl:-mx-16">
          <span className="text-xs font-medium uppercase tracking-[0.18em] text-ink-soft">Una solución de</span>
          <Image src={zentekLogo} alt="Zentek360" unoptimized className="h-11 w-auto" />
        </div>
      </aside>

      <section className="flex min-w-0 flex-col items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 block text-center">
            <BrandMark className="text-3xl text-brand" />
          </Link>

          <h1 className="font-heading text-2xl font-semibold text-ink">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-sm text-ink-soft">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>

          {footer ? (
            <div className="mt-6 border-t border-line pt-5 text-center text-sm text-ink-soft">{footer}</div>
          ) : null}
        </div>
      </section>
    </main>
  );
}

/* ------------------------------------------------------------- Skeletons */

/** Reserves the space content will occupy, so nothing jumps when it lands. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx("animate-pulse rounded-md bg-surface-muted", className ?? "h-4 w-full")}
    />
  );
}

export { cx };

/* --------------------------------------------------------------- Textarea */

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hint, error, id, className, required, ...rest },
  ref,
) {
  const generated = useId();
  const fieldId = id ?? generated;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-1">
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">
          {label}
        </label>
        {required ? (
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </div>

      <textarea
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hint && hintId, error && errorId) || undefined}
        className={cx(
          "min-h-24 w-full rounded-lg border bg-surface px-3 py-2 text-base text-ink",
          "placeholder:text-ink-faint transition-colors duration-150",
          error ? "border-danger" : "border-line-strong hover:border-ink-faint",
          className,
        )}
        {...rest}
      />

      {hint && !error ? (
        <p id={hintId} className="text-xs text-ink-faint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs text-danger">
          <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
});

/* ----------------------------------------------------------------- Select */

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  options: readonly { value: string; label: string }[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, options, id, className, required, ...rest },
  ref,
) {
  const generated = useId();
  const fieldId = id ?? generated;
  const hintId = `${fieldId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-1">
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">
          {label}
        </label>
        {required ? (
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </div>

      {/* A native select, deliberately. Android and iOS render it as their own
       * wheel, which is faster to use one-handed than any listbox we would
       * build, and it works with the keyboard for free. */}
      <select
        ref={ref}
        id={fieldId}
        required={required}
        aria-describedby={hint ? hintId : undefined}
        aria-invalid={error ? true : undefined}
        className={cx(
          "min-h-11 w-full cursor-pointer rounded-lg border bg-surface px-3 text-base text-ink",
          "transition-colors duration-150",
          error ? "border-danger" : "border-line-strong hover:border-ink-faint",
          className,
        )}
        {...rest}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {hint && !error ? (
        <p id={hintId} className="text-xs text-ink-faint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs text-danger">
          <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
});

/* -------------------------------------------------------------- Checkbox */

export function Checkbox({
  label,
  hint,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        // 20px box inside a 44px row: the label is part of the target, so the
        // whole line is tappable without the checkbox itself being huge.
        className="mt-0.5 size-5 shrink-0 cursor-pointer rounded border-line-strong accent-accent"
        {...rest}
      />
      <label htmlFor={id} className="cursor-pointer text-sm text-ink">
        {label}
        {hint ? <span className="mt-0.5 block text-xs text-ink-faint">{hint}</span> : null}
      </label>
    </div>
  );
}
