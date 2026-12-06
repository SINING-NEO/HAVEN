import type { ReactNode } from "react";
import { HelpButton } from "./Help";

export function Screen({
  children,
  liftHelp = false,
}: {
  children: ReactNode;
  liftHelp?: boolean;
}) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="mx-auto w-full max-w-[720px] px-4 py-6 pb-24">{children}</div>
      <HelpButton lift={liftHelp} />
    </div>
  );
}

export function PrimaryButton({
  children,
  type = "button",
  disabled,
  onClick,
}: {
  children: ReactNode;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 w-full rounded-xl bg-ink px-4 py-3 font-semibold text-paper disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  type = "button",
  onClick,
}: {
  children: ReactNode;
  type?: "button" | "submit";
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className="min-h-11 rounded-xl border border-line bg-raised px-4 py-3"
    >
      {children}
    </button>
  );
}
