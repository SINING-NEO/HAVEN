import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { PrimaryButton, Screen } from "../components/Screen";
import { completeOnboarding } from "../lib/api";
import { useSession } from "../lib/session";
import {
  AVATARS,
  CONSENT_KEYS,
  CONSENT_VERSION,
  errorCode,
  type AgeBand,
  type AvatarKey,
} from "../lib/types";

function draftBand(): AgeBand | null {
  const raw = sessionStorage.getItem("haven-onboarding");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { ageBand?: AgeBand; version?: string };
    if (parsed.version !== CONSENT_VERSION) return null;
    if (parsed.ageBand === "y15_17" || parsed.ageBand === "y18_25") return parsed.ageBand;
    return null;
  } catch {
    return null;
  }
}

export function Name() {
  const navigate = useNavigate();
  const { configured, ready, profileReady, session, profile, setProfile } = useSession();
  const [pseudonym, setPseudonym] = useState("");
  const [avatar, setAvatar] = useState<AvatarKey>("harbor");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const band = draftBand();

  if (!ready || (session && !profileReady)) {
    return (
      <Screen>
        <p>Loading…</p>
      </Screen>
    );
  }
  if (profile) return <Navigate to="/cafe" replace />;
  if (configured && !session) return <Navigate to="/enter" replace />;
  if (session && !band) return <Navigate to="/enter" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!band) return;
    setPending(true);
    setError("");
    try {
      const next = await completeOnboarding({
        pseudonym,
        avatarKey: avatar,
        ageBand: band,
        consents: CONSENT_KEYS.map((key) => ({
          document_key: key,
          document_version: CONSENT_VERSION,
        })),
      });
      sessionStorage.removeItem("haven-onboarding");
      setProfile(next);
      navigate("/cafe");
    } catch (caught) {
      const code = errorCode(caught);
      const messages: Record<string, string> = {
        pseudonym_taken: "That name is taken.",
        pseudonym_invalid: "Use 3–20 characters, with no email address or phone number.",
        consent_missing: "Go back and confirm the notices first.",
        not_configured: "Supabase is not configured.",
      };
      setError(messages[code] ?? "Could not save that name. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <h1 className="font-display text-4xl">Choose a name</h1>
      <p className="mt-3 text-soft">
        This is a pseudonym. HAVEN does not ask for your real name, school, or
        workplace.
      </p>
      <form className="mt-6 space-y-5" onSubmit={submit}>
        <label className="block">
          <span className="mb-1 block font-semibold">Pseudonym</span>
          <input
            required
            minLength={3}
            maxLength={20}
            value={pseudonym}
            onChange={(event) => setPseudonym(event.target.value)}
            className="w-full rounded-xl border border-line bg-raised px-3 py-3"
          />
        </label>
        <fieldset>
          <legend className="font-semibold">Avatar</legend>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {AVATARS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={avatar === key}
                aria-label={key}
                className={`flex min-h-11 items-center justify-center rounded-xl border p-2 ${
                  avatar === key ? "border-ink" : "border-line bg-raised"
                }`}
                onClick={() => setAvatar(key)}
              >
                <Avatar name={key} />
              </button>
            ))}
          </div>
        </fieldset>
        {error ? (
          <p className="text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <PrimaryButton type="submit" disabled={pending}>
          Enter the Cafe
        </PrimaryButton>
      </form>
    </Screen>
  );
}
