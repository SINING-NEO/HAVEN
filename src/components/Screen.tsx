import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useSession } from "../lib/session";
import { HelpButton } from "./Help";

export function Screen({
  children,
  liftHelp = false,
  wide = false,
}: {
  children: ReactNode;
  liftHelp?: boolean;
  wide?: boolean;
}) {
  const { session, profile } = useSession();
  const { pathname } = useLocation();
  const places = pathname === "/lobby" || pathname.startsWith("/room/");
  return (
    <div className="haven-page min-h-screen text-ink">
      <div className={`mx-auto w-full px-4 sm:px-6 ${wide ? "max-w-[1200px]" : "max-w-[720px]"}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line py-3">
          <div className="flex items-center gap-2 font-display text-xl tracking-[0.12em]">
            <svg aria-hidden="true" viewBox="0 0 32 32" className="size-8 text-study">
              <rect width="32" height="32" rx="9" fill="currentColor" />
              <path d="M8 24v-8a8 8 0 0 1 16 0v8M12 24v-8a4 4 0 0 1 8 0v8" fill="none" stroke="#fff4dd" strokeWidth="1.6" />
              <path d="M6 24.5h20" stroke="#fff4dd" strokeWidth="1.6" />
            </svg>
            HAVEN
          </div>
          {session && profile ? (
            <nav aria-label="Main" className="flex gap-1">
              <Link className="tab" to="/lobby" aria-current={places ? "page" : undefined}>Places</Link>
              <Link className="tab" to="/settings" aria-current={pathname === "/settings" ? "page" : undefined}>Settings</Link>
            </nav>
          ) : <span className="text-sm text-soft">Peer spaces · Singapore</span>}
        </div>
        <main className="py-5 pb-24 sm:py-7 sm:pb-24">{children}</main>
      </div>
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
