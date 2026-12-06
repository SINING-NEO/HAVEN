import {
  createContext,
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
];

type HelpApi = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const HelpContext = createContext<HelpApi | null>(null);

export function HelpProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <HelpContext.Provider value={{ open, setOpen }}>
      {children}
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-raised p-5 text-ink shadow-lg"
          >
            <h2 id={titleId} className="font-display text-3xl text-help">
              Talk to someone now
            </h2>
            <p className="mt-2 text-soft">HAVEN can’t give crisis support.</p>
            <div className="mt-4 flex flex-col gap-2">
              {LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-xl bg-help px-4 py-3 text-center font-semibold text-white"
                  {...(link.external
                    ? { target: "_blank", rel: "noreferrer" }
                    : {})}
                >
                  {link.label}
                </a>
              ))}
            </div>
            <p className="mt-4 text-sm text-soft">
              These are independent services. HAVEN does not place the call for you.
            </p>
            <p className="mt-2 text-sm">
              <a
                className="text-help underline"
                href="https://www.moh.gov.sg/seeking-healthcare/find-a-facility-or-service/mental-health-services/"
                target="_blank"
                rel="noreferrer"
              >
                More mental health services from MOH
              </a>
            </p>
            <p className="mt-4">You can stay, switch places, or leave.</p>
            <button
              ref={closeRef}
              type="button"
              className="mt-4 w-full rounded-xl border border-line bg-paper px-4 py-3"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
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
    <ul className="mt-6 space-y-2 text-base">
      {LINKS.map((link) => (
        <li key={link.href}>
          <a className="text-help underline" href={link.href}>
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
