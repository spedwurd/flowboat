// The patient screens' button: huge, high-contrast, and always an icon WITH a word.
import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "@/components/Icon";

const STYLES = {
  primary: "bg-primary text-white hover:bg-primary-dark",
  calm: "bg-calm text-white hover:bg-calm-dark",
  soft: "bg-soft text-ink ring-2 ring-line hover:bg-line",
} as const;

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  variant?: keyof typeof STYLES;
}

export function BigButton({ icon, label, variant = "primary", className = "", ...rest }: Props) {
  return (
    <button
      type="button"
      className={`flex min-h-20 w-full items-center justify-center gap-4 rounded-3xl px-6 text-2xl font-bold shadow-sm transition-colors active:scale-[0.98] disabled:opacity-50 sm:text-3xl ${STYLES[variant]} ${className}`}
      {...rest}
    >
      <Icon name={icon} className="size-9" />
      {label}
    </button>
  );
}
