import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Screen, PrimaryButton } from "../components/Screen";
import { EntrySteps } from "../components/EntrySteps";
import { useHelp } from "../components/Help";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/session";
import { CONSENT_VERSION, type AgeBand } from "../lib/types";

const LOCAL_PASSWORD = "haven-local-only";

function localSignIn() {
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

const BOXES = [
  {
    key: "terms",
    label:
      "I understand HAVEN is a peer space, not a clinic, not therapy, and not a crisis line.",
  },
  {
    key: "privacy",
    label:
      "I have read the draft privacy note. My email is for sign-in only and is not shown to other people.",
  },
  {
    key: "community_norms",
    label:
      "I will be kind, I don’t have to share anything personal, and I won’t ask for real names, schools, or contact details.",
  },
  {
    key: "safety_review",
    label:
      "I understand messages are not end-to-end encrypted. Moderators may read messages and reports to enforce the rules.",
  },
] as const;

export function Enter() {
  const navigate = useNavigate();
  const { setOpen } = useHelp();
  const { configured, ready, profileReady, session, profile } = useSession();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [ageBand, setAgeBand] = useState<AgeBand | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (!ready || (session && !profileReady)) {
    return (
      <Screen>
        <p>Loading…</p>
      </Screen>
    );
  }
  if (profile) return <Navigate to="/cafe" replace />;

  async function sendLink(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setPending(true);
    setError("");
    const address = email.trim();
    if (localSignIn()) {
      let { error: authError } = await supabase.auth.signInWithPassword({
        email: address,
        password: LOCAL_PASSWORD,
      });
      if (authError) {
        const created = await supabase.auth.signUp({
          email: address,
          password: LOCAL_PASSWORD,
        });
        authError = created.error;
        if (!created.error && !created.data.session) {
          setPending(false);
          setError("This computer could not open a session for that email.");
          return;
        }
      }
      setPending(false);
      if (authError) setError(authError.message);
      return;
    }
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: `${window.location.origin}/enter` },
    });
    setPending(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    setSent(true);
  }

  function continueOnboarding(event: FormEvent) {
    event.preventDefault();
    if (!ageBand || !session) return;
    if (!BOXES.every((box) => checked[box.key])) return;
    sessionStorage.setItem(
      `haven-onboarding:${session.user.id}`,
      JSON.stringify({ ageBand, version: CONSENT_VERSION }),
    );
    navigate("/name");
  }

  return (
    <Screen>
      <EntrySteps current={session ? 2 : 1} />
      <h1 className="font-display text-4xl">{session ? "Before you join" : "Sign in to HAVEN"}</h1>
      {!configured ? (
        <p className="mt-4 text-soft">
          Sign-in isn’t available on this site right now. You can still open Help without an account.
        </p>
      ) : null}
      {configured && !session ? (
        <form className="entry-card mt-5 space-y-4" onSubmit={sendLink}>
          <p>
            {localSignIn()
              ? "On this computer, no email is sent. The address is only your sign-in name, and it stays hidden from other people here."
              : "We’ll email you a sign-in link. That address stays hidden from other people here."}
          </p>
          <label className="block">
            <span className="mb-1 block font-semibold">Email</span>
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-line bg-raised px-3 py-3"
            />
          </label>
          {sent ? (
            <p className="text-good" role="status">
              Check your email for the link, then come back.
            </p>
          ) : null}
          {error ? (
            <p className="text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <PrimaryButton type="submit" disabled={pending || !configured}>
            {pending ? (localSignIn() ? "Signing in…" : "Sending link…") : localSignIn() ? "Continue" : sent ? "Send another link" : "Email me a link"}
          </PrimaryButton>
        </form>
      ) : null}
      {session && !profile ? (
        <form className="entry-card mt-5 space-y-5" onSubmit={continueOnboarding}>
          <fieldset>
            <legend className="font-semibold">Your age group</legend>
            <p className="mt-1 text-sm text-soft">
              People aged 15–17 and 18–25 use separate rooms. This choice is not
              shown as a label on your name.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["y15_17", "15–17"],
                  ["y18_25", "18–25"],
                ] as const
              ).map(([band, label]) => (
                <button
                  key={band}
                  type="button"
                  aria-pressed={ageBand === band}
                  className={`min-h-11 rounded-xl border px-4 py-3 text-left ${
                    ageBand === band
                      ? "border-ink bg-ink text-paper"
                      : "border-line bg-raised"
                  }`}
                  onClick={() => setAgeBand(band)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          {ageBand === "y15_17" ? (
            <p className="rounded-xl bg-warn/10 px-3 py-3 text-sm">
              Rooms for ages 15–17 stay closed until a guardian step has been
              reviewed. You can still enter the Cafe. You will not be placed with
              people aged 18–25.
            </p>
          ) : null}
          <p className="text-sm text-soft">
            Under 15 or 26 and older? Peer rooms aren’t available, but you can{" "}
            <button type="button" className="min-h-11 font-semibold text-help underline" onClick={() => setOpen(true)}>open Help</button>.
          </p>
          <fieldset className="space-y-3">
            <legend className="font-semibold">What to know before entering</legend>
            {BOXES.map((box) => (
              <label key={box.key} className="flex gap-3 rounded-xl border border-line bg-raised p-3">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  checked={Boolean(checked[box.key])}
                  onChange={(event) =>
                    setChecked((current) => ({
                      ...current,
                      [box.key]: event.target.checked,
                    }))
                  }
                />
                <span>{box.label}</span>
              </label>
            ))}
          </fieldset>
          <PrimaryButton
            type="submit"
            disabled={!ageBand || !BOXES.every((box) => checked[box.key])}
          >
            Continue to name &amp; avatar
          </PrimaryButton>
        </form>
      ) : null}
    </Screen>
  );
}
