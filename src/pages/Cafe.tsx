import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { useHelp } from "../components/Help";
import { PlaceArt } from "../components/PlaceArt";
import { Screen } from "../components/Screen";
import {
  keepPreference,
  loadLobby,
  noteCafeOpened,
  sendBaristaTurn,
  startBarista,
} from "../lib/api";
import { useSession } from "../lib/session";
import {
  ageLabel,
  errorCode,
  type BaristaMessage,
  type InteractionPreference,
} from "../lib/types";

const CHIPS: { id: InteractionPreference; label: string }[] = [
  { id: "casual", label: "Casual conversation" },
  { id: "listen", label: "Looking for someone to listen" },
  { id: "share", label: "Sharing experiences" },
  { id: "support", label: "Supporting others" },
  { id: "unspecified", label: "Just looking" },
];

const PLACES: Record<string, string> = {
  lounge: "The Lounge",
  garden: "The Garden",
  campfire: "The Campfire",
};

export function Cafe() {
  const { ready, profileReady, configured, session, profile } = useSession();
  const { setOpen: openHelp } = useHelp();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [lines, setLines] = useState<BaristaMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingChip, setPendingChip] = useState<InteractionPreference | null>(null);
  const [suggest, setSuggest] = useState<string | null>(null);
  const [listen, setListen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [replying, setReplying] = useState(false);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState("");
  const [talk, setTalk] = useState(false);
  const [openSlugs, setOpenSlugs] = useState<string[]>([]);

  // Only suggest a place that is open right now. A closed place is a dead end.
  useEffect(() => {
    if (!suggest || !profile?.id) return;
    let active = true;
    loadLobby()
      .then((rooms) => {
        if (active) setOpenSlugs(rooms.filter((room) => room.is_open).map((room) => room.slug));
      })
      .catch(() => {
        if (active) setOpenSlugs([]);
      });
    return () => {
      active = false;
    };
  }, [suggest, profile?.id]);

  useEffect(() => {
    if (!profile?.id) return;
    if (profile.cafe_opened_at && !talk) {
      setLoading(false);
      return;
    }
    void noteCafeOpened().catch(() => undefined);
    let active = true;
    startBarista()
      .then((started) => {
        if (!active) return;
        setSessionId(started.session_id);
        setLines(started.messages);
        setSuggest(started.suggest_slug);
        setError("");
      })
      .catch((caught) => {
        if (active) setError(errorCode(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.id, talk]);

  async function turn(body: string, chip: InteractionPreference | null) {
    if (!sessionId || replying) return;
    if (!navigator.onLine) {
      setError("offline");
      return;
    }
    setReplying(true);
    setError("");
    try {
      const result = await sendBaristaTurn(sessionId, body, chip);
      setLines((current) => [
        ...current,
        {
          id: `local-${current.length}-you`,
          role: "member",
          body:
            body.trim() ||
            CHIPS.find((item) => item.id === chip)?.label ||
            "",
          created_at: new Date().toISOString(),
        },
        {
          id: `local-${current.length}-host`,
          role: "host",
          body: result.say,
          created_at: new Date().toISOString(),
        },
      ]);
      setSuggest(result.suggest_slug);
      if (result.end) {
        setPendingChip(null);
      } else {
        setPendingChip(result.ask_to_keep && chip && chip !== "unspecified" ? chip : null);
      }
      if (result.crisis_signpost) openHelp(true);
      if (result.age_ineligible || result.cohort_review) {
        setPaused(
          result.age_ineligible
            ? "Peer places are paused on this account. You can still use Help."
            : "Peer places are paused on this account while someone checks your age group. You can still use Help.",
        );
      }
      if (result.end) setSessionId(null);
      setDraft("");
    } catch (caught) {
      setError(errorCode(caught));
    } finally {
      setReplying(false);
    }
  }

  async function saveChoice(keep: boolean) {
    if (!sessionId || !pendingChip) return;
    setError("");
    const wantsListen =
      pendingChip === "support" &&
      (listen ||
        document.querySelector<HTMLInputElement>('input[name="haven-listen"]')?.checked === true);
    try {
      const saved = await keepPreference(sessionId, pendingChip, keep);
      if (saved.suggest_slug) {
        sessionStorage.setItem("haven-suggestion", saved.suggest_slug);
        setSuggest(saved.suggest_slug);
      } else {
        sessionStorage.removeItem("haven-suggestion");
        setSuggest(null);
      }
      if (keep && wantsListen) {
        sessionStorage.setItem("haven-listen", "1");
      } else if (keep) {
        sessionStorage.removeItem("haven-listen");
      }
      setPendingChip(null);
    } catch (caught) {
      setError(errorCode(caught));
    }
  }

  function startAgain() {
    setLoading(true);
    setError("");
    setPaused("");
    setPendingChip(null);
    startBarista()
      .then((started) => {
        setSessionId(started.session_id);
        setLines(started.messages);
        setSuggest(started.suggest_slug);
      })
      .catch((caught) => setError(errorCode(caught)))
      .finally(() => setLoading(false));
  }

  function onSend(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    void turn(draft, null);
  }

  if (!ready || !profileReady) {
    return (
      <Screen>
        <p>Loading…</p>
      </Screen>
    );
  }
  if (!configured || !session) return <Navigate to="/enter" replace />;
  if (!profile) return <Navigate to="/name" replace />;
  if (profile.cafe_opened_at && !talk) {
    return (
      <Screen>
        <p className="text-sm font-semibold text-cafe">Cafe</p>
        <h1 className="mt-1 font-display text-4xl">Hi {profile.pseudonym}.</h1>
        <p className="mt-2 text-soft">You can talk with the host, or go straight to places.</p>
        <div className="mt-6 grid gap-3">
          <button
            type="button"
            className="min-h-11 rounded-xl border border-line bg-raised px-4 py-3 font-semibold"
            onClick={() => {
              setLoading(true);
              setTalk(true);
            }}
          >
            Talk with the host
          </button>
          <Link
            to="/lobby"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-raised px-4 py-3 font-semibold"
          >
            Go to places
          </Link>
        </div>
      </Screen>
    );
  }

  return (
    <Screen liftHelp>
      <p className="text-sm font-semibold text-cafe">Cafe</p>
      <h1 className="mt-1 font-display text-4xl">Hi {profile.pseudonym}.</h1>
      <p className="mt-2 text-soft">Your age group is {ageLabel(profile.age_band)}.</p>
      <ConnectionBanner context="The host needs a connection. Places and Help stay available." />
      <div className="mt-4 overflow-hidden rounded-2xl border border-line">
        <PlaceArt slug="cafe" />
      </div>
      {loading ? <p className="mt-4">Loading…</p> : null}
      {error && error !== "offline" ? (
        <p className="mt-4 text-danger" role="alert">
          The host could not reply ({error}). You can still pick a place or open Help.
        </p>
      ) : null}
      {error === "offline" ? (
        <p className="mt-4 text-danger" role="alert">
          You’re offline. Your draft is still here.
        </p>
      ) : null}
      {paused ? (
        <p className="mt-4 rounded-xl bg-help/10 px-3 py-3" role="status">
          {paused}
        </p>
      ) : null}
      <ol className="mt-4 space-y-3" aria-live="polite">
        {lines.map((line) => (
          <li
            key={line.id}
            className={`max-w-[85%] rounded-2xl px-3 py-2 ${
              line.role === "member" ? "ml-auto bg-ink text-paper" : "bg-raised"
            }`}
          >
            <span className="block text-xs opacity-80">{line.role === "member" ? "You" : "Host"}</span>
            {line.body}
          </li>
        ))}
      </ol>
      {!loading && lines.length === 0 ? (
        <p className="mt-4 text-soft">The host has not spoken yet. You can go to places anyway.</p>
      ) : null}
      {replying ? <p className="mt-3 text-soft">Host is replying</p> : null}
      {sessionId ? (
      <div className="mt-4 flex flex-wrap gap-2">
        {CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            disabled={replying}
            className="min-h-11 rounded-xl border border-line bg-paper px-3 py-2 disabled:opacity-60"
            onClick={() => void turn("", chip.id)}
          >
            {chip.label}
          </button>
        ))}
      </div>
      ) : null}
      {pendingChip ? (
        <div className="mt-4 rounded-2xl border border-line bg-raised p-4">
          <p>Should I keep this choice for this visit? Other people will not see it.</p>
          {pendingChip === "support" ? (
            <label className="mt-3 flex items-start gap-2">
              <input
                name="haven-listen"
                type="checkbox"
                checked={listen}
                onChange={(event) => setListen(event.target.checked)}
              />
              <span>Happy to listen, for this visit only. It is not a score.</span>
            </label>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-11 rounded-xl bg-ink px-4 py-2 text-paper"
              onClick={() => void saveChoice(true)}
            >
              Keep it for this visit
            </button>
            <button
              type="button"
              className="min-h-11 rounded-xl border border-line px-4 py-2"
              onClick={() => void saveChoice(false)}
            >
              Don’t save it
            </button>
          </div>
        </div>
      ) : null}
      {sessionId ? (
      <form className="mt-4" onSubmit={onSend}>
        <label className="block">
          <span className="sr-only">Message the host</span>
          <textarea
            value={draft}
            maxLength={600}
            rows={3}
            onChange={(event) => setDraft(event.target.value)}
            className="w-full rounded-xl border border-line bg-raised px-3 py-3"
          />
        </label>
        <button type="submit" className="mt-2 min-h-11 rounded-xl bg-ink px-4 py-2 font-semibold text-paper">
          Send
        </button>
      </form>
      ) : null}
      {!loading && !sessionId ? (
        <button
          type="button"
          className="mt-4 min-h-11 rounded-xl border border-line bg-raised px-4 py-2"
          onClick={startAgain}
        >
          Talk to the host again
        </button>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        {suggest && PLACES[suggest] && openSlugs.includes(suggest) ? (
          <Link
            to={`/room/${suggest}`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-raised px-5 py-3"
          >
            {PLACES[suggest]} is one option
          </Link>
        ) : null}
        <Link
          to="/lobby"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ink px-5 py-3 font-semibold text-paper"
        >
          Go to places
        </Link>
      </div>
    </Screen>
  );
}
