import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { useHelp } from "../components/Help";
import { Barista } from "../components/PlaceArt";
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
  const [picked, setPicked] = useState("");
  const [pendingChip, setPendingChip] = useState<InteractionPreference | null>(null);
  const [suggest, setSuggest] = useState<string | null>(null);
  const [listen, setListen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [replying, setReplying] = useState(false);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState("");
  const [talk, setTalk] = useState(false);
  const [openSuggestion, setOpenSuggestion] = useState<string | null>(null);

  // Only suggest a place that is open right now. A closed place is a dead end.
  useEffect(() => {
    setOpenSuggestion(null);
    if (!suggest || !profile?.id) return;
    let active = true;
    loadLobby()
      .then((rooms) => {
        if (active && rooms.some((room) => room.slug === suggest && room.is_open)) {
          setOpenSuggestion(suggest);
        }
      })
      .catch(() => undefined);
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
      setPicked("");
      setError("offline");
      return;
    }
    setPicked(chip ?? "");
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
      setPicked("");
      setError(errorCode(caught));
    } finally {
      setReplying(false);
    }
  }

  async function saveChoice(keep: boolean) {
    if (!profile || !sessionId || !pendingChip) return;
    setError("");
    const wantsListen = pendingChip === "support" && listen;
    const suggestionKey = `haven-suggestion:${profile.id}`;
    const badgeKey = `haven-listen:${profile.id}`;
    try {
      const saved = await keepPreference(sessionId, pendingChip, keep);
      if (keep && saved.suggest_slug) {
        sessionStorage.setItem(suggestionKey, saved.suggest_slug);
      } else {
        sessionStorage.removeItem(suggestionKey);
      }
      setSuggest(saved.suggest_slug ?? null);
      if (keep && wantsListen) {
        sessionStorage.setItem(badgeKey, "1");
      } else {
        sessionStorage.removeItem(badgeKey);
      }
      setPendingChip(null);
    } catch (caught) {
      setError(errorCode(caught));
    }
  }

  function startAgain() {
    setLoading(true);
    setError("");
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

  const hostOpen = !profile.cafe_opened_at || talk;
  const peerNotice = paused || (
    profile.status === "cohort_review"
      ? "Peer places are paused on this account while someone checks your age group. You can still use Help."
      : profile.status !== "active" && profile.status !== "points_frozen"
        ? "Peer places are paused on this account. You can still use Help."
        : ""
  );
  const suggestedPlace = suggest && suggest === openSuggestion ? PLACES[suggest] : null;

  return (
    <Screen liftHelp={hostOpen}>
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-soft">The Cafe</p>
          <h1 className="mt-1 break-words font-display text-4xl">Hi {profile.pseudonym}.</h1>
        </div>
        <div className="h-20 w-20 shrink-0 rotate-3 overflow-hidden rounded-full border-4 border-dashed border-cafe bg-raised p-1 [&>svg]:rounded-full">
          <Barista />
        </div>
      </header>
      <ConnectionBanner context="The host and live places need a connection. Help is still available." />
      <section aria-labelledby="peer-places" className="mt-5 rounded-2xl border border-line bg-raised p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
        <div>
          <h2 id="peer-places" className="text-lg font-semibold">Peer places</h2>
          {peerNotice ? (
            <p className="mt-1 text-soft" role="status">{peerNotice}</p>
          ) : (
            <p className="mt-1 text-soft">See what’s open for ages {ageLabel(profile.age_band)}. You can listen or chat.</p>
          )}
        </div>
        {peerNotice ? (
          <Link to="/settings" className="mt-2 inline-flex min-h-11 shrink-0 items-center underline sm:mt-0">
            Account settings
          </Link>
        ) : (
          <Link to="/lobby" className="mt-3 inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-ink px-4 py-2 font-semibold text-paper sm:mt-0">
            Browse places
          </Link>
        )}
      </section>
      <section aria-labelledby="cafe-host" className="mt-6 border-t border-line pt-4">
        <div className="flex items-baseline gap-2">
          <h2 id="cafe-host" className="text-lg font-semibold">Cafe host</h2>
          <span className="rounded-full bg-cafe/10 px-2 py-0.5 text-xs font-semibold text-soft">Optional</span>
        </div>
        <p className="mt-1 text-soft">The host is automated. Other members don’t see your replies here.</p>
        {!hostOpen ? (
          <button
            type="button"
            className="mt-3 min-h-11 rounded-xl border border-line bg-raised px-4 py-2 font-semibold"
            onClick={() => {
              setLoading(true);
              setTalk(true);
            }}
          >
            Talk with the host
          </button>
        ) : (
          <>
            {loading ? <p className="mt-3 text-soft" role="status">Opening the host conversation…</p> : null}
            {error ? (
              <p className="mt-3 text-danger" role="alert">
                {error === "offline" ? "You’re offline. Your draft is still here." : "The host couldn’t reply. Try again in a moment."}
              </p>
            ) : null}
            <ol className="mt-3 space-y-2" aria-label="Host conversation" aria-live="polite">
              {lines.map((line) => (
                <li
                  key={line.id}
                  className={`w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl border border-line px-3 py-2 text-ink ${line.role === "member" ? "ml-auto bg-[#e3ece2]" : "bg-[#efe6d6]"}`}
                >
                  <span className="block text-xs font-semibold">{line.role === "member" ? "You" : "Cafe host"}</span>
                  {line.body}
                </li>
              ))}
            </ol>
            {replying ? <p className="mt-3 text-sm text-soft" role="status">The host is replying…</p> : null}
            {sessionId ? (
              <fieldset className="mt-4">
                <legend className="text-sm font-semibold">Choose a reply or write your own</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CHIPS.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={replying}
                      aria-pressed={picked === chip.id}
                      className="menu-reply text-sm disabled:opacity-60"
                      onClick={() => { void turn("", chip.id); }}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </fieldset>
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
                  <span className="text-sm font-semibold">Message the host</span>
                  <textarea
                    value={draft}
                    maxLength={600}
                    rows={2}
                    placeholder="Write to the Cafe host…"
                    onChange={(event) => setDraft(event.target.value)}
                    className="mt-1 block w-full rounded-xl border border-line bg-raised px-3 py-2"
                  />
                </label>
                <button type="submit" disabled={replying || !draft.trim()} className="mt-2 min-h-11 rounded-xl bg-ink px-4 py-2 font-semibold text-paper disabled:opacity-50">
                  Send
                </button>
              </form>
            ) : null}
            {!loading && !sessionId ? (
              <button
                type="button"
                className="mt-3 min-h-11 rounded-xl border border-line bg-raised px-4 py-2"
                onClick={startAgain}
              >
                {error ? "Try the host again" : "Talk to the host again"}
              </button>
            ) : null}
            {!peerNotice && (suggestedPlace || lines.length > 1) ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-2">
                {suggestedPlace ? (
                  <Link to={`/room/${suggest}`} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 py-2">
                    {suggestedPlace} is one option
                  </Link>
                ) : null}
                <Link to="/lobby" className="inline-flex min-h-11 items-center underline">See all places</Link>
              </div>
            ) : null}
          </>
        )}
      </section>
    </Screen>
  );
}
