import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

const LINKS = [
  { href: "tel:995", label: "Call 995 if you are in immediate danger", external: false },
  { href: "tel:1767", label: "Call Samaritans of Singapore 1767", external: false },
  {
    href: "https://wa.me/6591511767",
    label: "WhatsApp SOS CareText 9151 1767",
    external: true,
  },
  { href: "tel:1771", label: "Call national mindline 1771", external: false },
  { href: "https://wa.me/6566691771", label: "WhatsApp mindline 6669 1771", external: true },
  { href: "https://mindline.sg", label: "Open mindline.sg", external: true },
  { href: "https://www.moh.gov.sg/seeking-healthcare/find-a-facility-or-service/mental-health-services/", label: "More mental health services from MOH", external: true },
];

type HelpApi = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const HelpContext = createContext<HelpApi | null>(null);

export function HelpProvider({ children }: { children: ReactNode }) {
  const [open, show] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const setOpen = useCallback((next: boolean) => {
    if (next && !open) returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    show(next);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        show(false);
      } else if (event.key === "Tab") {
        const items = sheetRef.current?.querySelectorAll<HTMLElement>("button, a[href]");
        if (!items?.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <HelpContext.Provider value={{ open, setOpen }}>
      <div inert={open}>{children}</div>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center">
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-raised p-5 text-ink shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Help &amp; support</p>
                <h2 id={titleId} className="mt-1 font-display text-3xl text-help">Talk to someone now</h2>
              </div>
              <button ref={closeRef} type="button" className="min-h-11 rounded-xl border border-line px-3 font-semibold" onClick={() => setOpen(false)}>Close</button>
            </div>
            <p className="mt-2 text-soft">HAVEN can’t give crisis support.</p>
            <HelpLinks />
            <p className="mt-4 text-sm text-soft">
              These are independent services. HAVEN does not place the call for you.
            </p>
            <p className="mt-4">You can stay, switch places, or leave.</p>
          </div>
        </div>
      ) : null}
    </HelpContext.Provider>
  );
}

export function useHelp(): HelpApi {
  const value = useContext(HelpContext);
  if (!value) throw new Error("HelpProvider missing");
  return value;
}

export function HelpButton({ lift = false }: { lift?: boolean }) {
  const { setOpen } = useHelp();
  return (
    <button
      type="button"
      className={`fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-help text-sm font-semibold text-white ${
        lift ? "bottom-28" : "bottom-4"
      }`}
      aria-label="Help and support lines"
      onClick={() => setOpen(true)}
    >
      Help
    </button>
  );
}

export function HelpLinks() {
  return (
    <ul className="mt-4 grid gap-2 text-base sm:grid-cols-2">
      {LINKS.map((link, index) => (
        <li key={link.href} className={index === 0 ? "sm:col-span-2" : ""}>
          <a
            className={`flex h-full min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
              index === 0 ? "border-help bg-help font-semibold text-white" : "border-line text-help hover:border-help"
            }`}
            href={link.href}
            {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}
          >
            {link.label}
            <span aria-hidden="true">{link.external ? "↗" : "→"}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
