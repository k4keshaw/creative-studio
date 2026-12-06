import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { PALETTES, paletteCss } from "../lib/palettes";
import { cx } from "../lib/util";

export function Modal({
  open,
  onClose,
  title,
  children,
  width = "max-w-lg",
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  width?: string;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-[2px] fade-in" onClick={onClose} />
      <div className={cx("relative w-full card shadow-2xl shadow-black/10 pop-in max-h-[90vh] flex flex-col", width)} role="dialog" aria-modal="true">
        {title && (
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            <button className="btn-icon -mr-2" onClick={onClose} aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="px-6 pb-6 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-line flex justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  danger?: boolean;
}

export function Menu({ trigger, items, align = "right" }: { trigger: ReactNode; items: MenuItem[]; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div className="relative" ref={ref} onClick={(e) => e.stopPropagation()}>
      <div
        onClick={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        {trigger}
      </div>
      {open && (
        <div
          className={cx(
            "absolute z-40 mt-1 min-w-44 card shadow-xl shadow-black/10 p-1 pop-in",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {items.map((it) => (
            <button
              key={it.label}
              onClick={(e) => {
                e.preventDefault();
                setOpen(false);
                it.onClick();
              }}
              className={cx(
                "w-full flex items-center gap-2.5 px-3 h-9 rounded-lg text-sm text-left hover:bg-soft",
                it.danger ? "text-red-600" : "text-ink-2",
              )}
            >
              {it.icon}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className = "",
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cx("seg", className)} role="radiogroup">
      {options.map((o) => (
        <button key={o.value} data-on={o.value === value} onClick={() => onChange(o.value)} role="radio" aria-checked={o.value === value}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Range({
  value,
  min,
  max,
  step = 0.1,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      className="range"
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ ["--fill" as string]: `${fill}%` }}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cx("relative h-5 w-9 rounded-full transition-colors", on ? "bg-ink" : "bg-line-2")}
    >
      <span className={cx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

export function PaletteSwatches({
  value,
  onChange,
  allowAuto,
  allowInherit,
  size = 28,
}: {
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  allowAuto?: boolean;
  allowInherit?: boolean;
  size?: number;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {allowAuto && (
        <button
          title="Auto: picked from your prompt"
          onClick={() => onChange("auto")}
          className={cx(
            "rounded-full border text-[10px] font-semibold text-muted bg-white",
            value === "auto" ? "ring-2 ring-ink ring-offset-2 border-transparent" : "border-line-2",
          )}
          style={{ width: size, height: size }}
        >
          Auto
        </button>
      )}
      {allowInherit && (
        <button
          title="Same as project"
          onClick={() => onChange(undefined)}
          className={cx(
            "rounded-full border text-[9px] font-semibold text-muted bg-white",
            value === undefined ? "ring-2 ring-ink ring-offset-2 border-transparent" : "border-line-2",
          )}
          style={{ width: size, height: size }}
        >
          Proj
        </button>
      )}
      {PALETTES.map((p) => (
        <button
          key={p.id}
          title={p.name}
          aria-label={p.name}
          onClick={() => onChange(p.id)}
          className={cx("rounded-full border border-black/5", value === p.id && "ring-2 ring-ink ring-offset-2")}
          style={{ width: size, height: size, background: paletteCss(p) }}
        />
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="label">{label}</span>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function Orb({ size = 28, variant = "" }: { size?: number; variant?: "" | "sunset" | "mint" }) {
  return <span className={cx("orb inline-block shrink-0", variant && `orb-${variant}`)} style={{ width: size, height: size }} />;
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="card p-10 text-center">
      <div className="mx-auto mb-4 w-fit">
        <Orb size={44} />
      </div>
      <h3 className="font-semibold">{title}</h3>
      {body && <p className="text-sm text-muted mt-1">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
