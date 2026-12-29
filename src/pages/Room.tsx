import { useCallback, FormEvent, Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { useHelp } from "../components/Help";
import { PlaceArt } from "../components/PlaceArt";
import { Screen } from "../components/Screen";

// The 3D scene (three.js) loads only when a member has actually entered a place.
const PlaceSpace = lazy(() =>
  import("../space/PlaceSpace").then((module) => ({ default: module.PlaceSpace })),
);
import {
  acknowledge,
  blockUser,
  heartbeat,
  joinRoom,
  leaveRoom,
  loadAckCandidates,
  loadMessages,
  loadPresence,
  reportUser,
  sendMessage,
} from "../lib/api";
import { useSession } from "../lib/session";
import { supabase } from "../lib/supabase";
import {
  errorCode,
  type Presence,
  type AckKind,
  type ReportCategory,
  type RoomMessage,
} from "../lib/types";

const NORMS = [
  "You can listen without fixing.",
  "You don’t have to share anything personal.",
  "No insults, sexual comments, hate, or requests for real names, schools, workplaces, or social accounts.",
  "Don’t repeat someone’s story outside HAVEN.",
  "If you are worried about someone’s safety, use Help for yourself and Report if you are concerned about them.",
];

const EXTRA: Record<string, string> = {
  study: "No grade comparisons, no “just work harder,” no unsolicited study plans.",
  campfire: "You can speak in general terms. Details that could identify you are yours to keep.",
};

const THANKS: { id: AckKind; label: string }[] = [
  { id: "heard", label: "I felt heard" },
  { id: "kindness", label: "This was kind" },
  { id: "presence", label: "Thanks for being here" },
];

const REPORTS: { id: ReportCategory; label: string }[] = [
  { id: "harassment", label: "Harassment" },
  { id: "sexual", label: "Sexual" },
  { id: "hate", label: "Hate" },
  { id: "spam", label: "Spam" },
  { id: "doxxing", label: "Sharing personal details" },
  { id: "age_eligibility", label: "Age eligibility" },
  { id: "safety_concern_for_other", label: "Worried about someone" },
  { id: "other", label: "Something else" },
];

const OFFLINE_SEND = "You’re offline. This message stays in the box.";

export function Room() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { open: helpOpen, setOpen: openHelp } = useHelp();
  const { ready, profileReady, configured, session, profile } = useSession();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [visitId, setVisitId] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [people, setPeople] = useState<Presence[]>([]);
  const [draft, setDraft] = useState("");
  const [joinError, setJoinError] = useState("");
  const [sendError, setSendError] = useState("");
  const [notice, setNotice] = useState("");
  const [paused, setPaused] = useState("");
  const [selected, setSelected] = useState<Presence | null>(null);
  const [category, setCategory] = useState<ReportCategory | "">("");
  const [reportNote, setReportNote] = useState("");
  const [normsOpen, setNormsOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(true);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [feedError, setFeedError] = useState("");
  const [loadedRoomId, setLoadedRoomId] = useState<string | null>(null);
  const [ackKind, setAckKind] = useState<AckKind | "">("");
  const [ackNote, setAckNote] = useState("");
  const [ackError, setAckError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [live, setLive] = useState(true);
  const visitRef = useRef<string | null>(null);
  const badgeRef = useRef(false);
  const mountedRef = useRef(true);
  const logRef = useRef<HTMLOListElement>(null);
  const followRef = useRef(true);
  const lastId = messages[messages.length - 1]?.id;
  const [expanded, setExpanded] = useState(false);
  const [chatHidden, setChatHidden] = useState(false);
  const [peopleShown, setPeopleShown] = useState(false);
  const [seenId, setSeenId] = useState(lastId);
  const unread = chatHidden && lastId !== seenId;
  const expandRef = useRef<HTMLButtonElement>(null);
  // Keep the newest message in view, unless the reader has scrolled up.
  useEffect(() => {
    const log = logRef.current;
    if (log && followRef.current) log.scrollTop = log.scrollHeight;
  }, [lastId, expanded, chatHidden]);
  const closeExpanded = useCallback(() => {
    setExpanded(false);
    window.setTimeout(() => expandRef.current?.focus());
  }, []);
  useEffect(() => {
    if (!expanded) return;
    // Capture phase: an open dialog is still on screen, so Esc closes that first.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("div.fixed.inset-0")) closeExpanded();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [expanded, closeExpanded]);


  useEffect(() => {
    visitRef.current = visitId;
  }, [visitId]);

  // Leaving by any route (browser back, closing a tab inside the SPA) frees the seat.
  // The server still expires seats on its own after 45 seconds without a heartbeat.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const current = visitRef.current;
      if (!current) return;
      visitRef.current = null;
      void leaveRoom(current).catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    const clear = () => setSendError((current) => (current === OFFLINE_SEND ? "" : current));
    window.addEventListener("online", clear);
    return () => window.removeEventListener("online", clear);
  }, []);

  const PAUSED = "Peer places are paused on this account. You can still use Help.";

  // The server closed this seat (another tab, a long sleep, or a stale-seat sweep).
  // join_room closes any other open visit, so this never creates a second seat.
  async function rejoin(): Promise<boolean> {
    try {
      const joined = await joinRoom(slug, badgeRef.current);
      if (!mountedRef.current) {
        await leaveRoom(joined.visit_id).catch(() => undefined);
        return false;
      }
      setVisitId(joined.visit_id);
      return true;
    } catch (caught) {
      if (!mountedRef.current) return false;
      const code = errorCode(caught);
      setVisitId(null);
      if (code === "not_active") setPaused(PAUSED);
      else setJoinError(code);
      return false;
    }
  }

  useEffect(() => {
    if (!visitId || !slug) return;
    if (sessionStorage.getItem(`haven-norms-${slug}`) === "1") return;
    setNormsOpen(true);
  }, [visitId, slug]);

  useEffect(() => {
    if (!profile || !supabase) return;
    let cancelled = false;
    supabase
      .from("rooms")
      .select("id, name, purpose")
      .eq("slug", slug)
      .maybeSingle()
      .then(async ({ data }) => {
        if (cancelled) return;
        if (!data) {
          setJoinError("room_closed");
          return;
        }
        setRoomId(data.id);
        setRoomName(data.name);
        setPurpose(data.purpose);
        try {
          const badgeKey = `haven-listen:${profile.id}`;
          const listening = sessionStorage.getItem(badgeKey) === "1";
          const joined = await joinRoom(slug, listening);
          if (cancelled) {
            await leaveRoom(joined.visit_id);
            return;
          }
          if (listening) sessionStorage.removeItem(badgeKey);
          badgeRef.current = listening;
          setVisitId(joined.visit_id);
        } catch (caught) {
          if (!cancelled) setJoinError(errorCode(caught));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [profile?.id, slug]);

  useEffect(() => {
    if (!visitId) return;
    let stopped = false;
    let busy = false;
    const beat = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        await heartbeat(visitId);
      } catch (caught) {
        if (stopped) return;
        const code = errorCode(caught);
        if (code === "not_active") {
          setPaused(PAUSED);
          setVisitId(null);
        } else if (code === "visit_missing") {
          await rejoin();
        }
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(() => void beat(), 20000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void beat();
    };
    const onOnline = () => void beat();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [visitId]);

  useEffect(() => {
    if (!roomId || !visitId || !supabase) return;
    const client = supabase;
    let cancelled = false;
    const refresh = async () => {
      if (!navigator.onLine) return;
      try {
        const [nextMessages, nextPeople, nextCandidates] = await Promise.all([
          loadMessages(roomId),
          loadPresence(roomId),
          visitId ? loadAckCandidates(visitId) : Promise.resolve([]),
        ]);
        if (!cancelled) {
          setMessages(nextMessages);
          setPeople(nextPeople);
          setCandidates((nextCandidates ?? []).map((person) => person.user_id));
          setLoadedRoomId(roomId);
          setFeedError("");
        }
      } catch (caught) {
        if (!cancelled) setFeedError(errorCode(caught));
      }
    };
    void refresh();
    const poll = window.setInterval(() => void refresh(), 3000);
    const onOnline = () => void refresh();
    window.addEventListener("online", onOnline);
    const channel = client
      .channel(`room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` },
        () => void refresh(),
      )
      .subscribe((status) => {
        if (!cancelled) setLive(status === "SUBSCRIBED");
      });
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.removeEventListener("online", onOnline);
      void client.removeChannel(channel);
    };
  }, [roomId, visitId]);

  if (!ready || !profileReady) {
    return (
      <Screen liftHelp>
        <p>Loading…</p>
      </Screen>
    );
  }
  if (!configured || !session) return <Navigate to="/enter" replace />;
  if (!profile) return <Navigate to="/name" replace />;

  async function goLobby() {
    const current = visitRef.current;
    visitRef.current = null;
    if (current) await leaveRoom(current).catch(() => undefined);
    navigate("/lobby");
  }

  async function onSend(event: FormEvent) {
    event.preventDefault();
    if (!visitId || !draft.trim()) return;
    if (!navigator.onLine) {
      setSendError(OFFLINE_SEND);
      return;
    }
    setSendError("");
    try {
      const result = await sendMessage(visitId, draft);
      setDraft("");
      if (result.crisis_signpost) openHelp(true);
      if (result.age_ineligible) {
        setPaused("Peer places are paused on this account. You can still use Help.");
        openHelp(true);
        setVisitId(null);
      } else if (result.cohort_review) {
        setPaused(
          "Peer places are paused on this account while someone checks your age group. You can still use Help.",
        );
        openHelp(true);
        setVisitId(null);
      } else if (result.contact_withheld) {
        setSendError("Phone numbers and email addresses stay off HAVEN.");
      } else if (result.withheld) {
        setSendError("That wasn’t sent.");
      } else if (roomId) {
        setMessages(await loadMessages(roomId));
      }
    } catch (caught) {
      const code = errorCode(caught);
      if (code === "not_active") {
        setPaused(PAUSED);
        setVisitId(null);
        return;
      }
      if (code === "visit_missing") {
        const back = await rejoin();
        if (back) {
          setSendError("You were reconnected to this place. Your message is still in the box. Send it again when you’re ready.");
        }
        return;
      }
      setSendError(
        code === "rate_limited"
          ? "You can send again in a moment."
          : "Could not send that. Your message is still in the box.",
      );
    }
  }

  async function onAcknowledge(event: FormEvent) {
    event.preventDefault();
    if (!selected || !visitId || !ackKind) return;
    if (!navigator.onLine) {
      setAckError("You’re offline. The thank-you was not sent.");
      return;
    }
    setAckError("");
    try {
      const result = await acknowledge(visitId, selected.user_id, ackKind, ackNote);
      if (result.crisis_signpost) openHelp(true);
      if (result.age_ineligible) {
        setPaused("Peer places are paused on this account. You can still use Help.");
        openHelp(true);
        setVisitId(null);
      } else if (result.cohort_review) {
        setPaused(
          "Peer places are paused on this account while someone checks your age group. You can still use Help.",
        );
        openHelp(true);
        setVisitId(null);
      } else if (result.contact_withheld) {
        setAckError("Phone numbers and email addresses stay off HAVEN.");
      } else if (result.withheld) {
        setAckError("That wasn’t sent.");
      } else if (result.cap_reached) {
        setNotice("Sent. Today’s progress limit is reached.");
        setSelected(null);
      } else {
        setNotice("Sent.");
        setSelected(null);
      }
      setAckKind("");
      setAckNote("");
      setCandidates((current) => current.filter((id) => id !== selected.user_id));
    } catch (caught) {
      const code = errorCode(caught);
      const copy: Record<string, string> = {
        too_soon: "Not yet. Keep talking, or come back to this in a little while.",
        need_messages: "Not yet. Keep talking, or come back to this in a little while.",
        daily_send_cap: "You’ve sent today’s thanks. You can still talk.",
        points_frozen: "Thanks can’t be sent from this account right now.",
        blocked: "You won’t see each other here.",
      };
      setAckError(copy[code] ?? "Could not send that.");
    }
  }

  async function onBlock() {
    if (!selected) return;
    if (!navigator.onLine) {
      setDialogError("You’re offline. Nothing was blocked yet. Try again when you’re back.");
      return;
    }
    setDialogError("");
    try {
      await blockUser(selected.user_id);
    } catch {
      setDialogError("That didn’t go through. Try again, or use Help if you need support now.");
      return;
    }
    setNotice("You won’t see each other here.");
    setSelected(null);
    if (roomId) {
      try {
        const [nextMessages, nextPeople] = await Promise.all([
          loadMessages(roomId),
          loadPresence(roomId),
        ]);
        setMessages(nextMessages);
        setPeople(nextPeople);
      } catch {
        // The next refresh tick will bring the list up to date.
      }
    }
  }

  async function onReport(event: FormEvent) {
    event.preventDefault();
    if (!selected || !category) return;
    if (!navigator.onLine) {
      setDialogError("You’re offline. The report was not sent. Your note is still here.");
      return;
    }
    setDialogError("");
    const latest = [...messages].reverse().find((message) => message.user_id === selected.user_id);
    try {
      await reportUser({
        reportedId: selected.user_id,
        category,
        details: reportNote,
        messageId: latest?.id ?? null,
        roomId,
      });
    } catch {
      setDialogError("The report didn’t send. Your note is still here. Try again, or use Help if you need support now.");
      return;
    }
    setNotice("Thanks. A person on the team will look at this. If you need support now, use Help.");
    setSelected(null);
    setCategory("");
    setReportNote("");
  }

  const joinCopy: Record<string, string> = {
    outside_window: "This place is closed right now.",
    cohort_closed: "Rooms for ages 15–17 are not open yet.",
    full: "This place is full.",
    room_closed: "This place is closed.",
    not_active: "Peer places are paused on this account. You can still use Help.",
  };
  const feedReady = loadedRoomId !== null && loadedRoomId === roomId;

  return (
    <Screen wide>
      <header className="surface flex items-start justify-between gap-3 border-t-8 p-3" style={{ borderTopColor: `var(--color-${slug})` }}>
        <div>
          <button type="button" className="min-h-11 text-sm font-semibold text-soft underline" onClick={() => void goLobby()}>
            Places
          </button>
          <h1 className="font-display text-4xl">{roomName || "Place"}</h1>
          <p className="mt-1 text-soft">{purpose}</p>
        </div>
      </header>
      <div className="surface sticky top-[env(safe-area-inset-top,0px)] z-20 mt-2 flex flex-wrap items-center gap-x-4 px-3 py-1">
        {visitId ? (
          <a href="#room-conversation" className="inline-flex min-h-11 items-center text-sm font-semibold underline">
            Jump to conversation
          </a>
        ) : null}
        <button type="button" className="min-h-11 text-sm text-soft underline" onClick={() => setNormsOpen(true)}>
          How we treat each other
        </button>
        {visitId ? (
          <button ref={expandRef} type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => setExpanded(true)}>
            Expand room
          </button>
        ) : null}
        <button
          type="button"
          className="ml-auto min-h-11 rounded-xl border border-line bg-raised px-3 py-2"
          onClick={() => void goLobby()}
        >
          Leave
        </button>
      </div>
      <ConnectionBanner context="Messages may not send until you are back." />
      {paused ? (
        <p className="mt-4 rounded-xl bg-help/10 px-3 py-3" role="status">
          {paused}
        </p>
      ) : null}
      {joinError ? (
        <p className="mt-4 rounded-xl bg-warn/10 px-3 py-3" role="status">
          {joinCopy[joinError] ?? "You can’t enter this place right now."}{" "}
          <Link className="underline" to={joinError === "cohort_closed" ? "/cafe" : "/lobby"}>
            {joinError === "cohort_closed" ? "Back to the Cafe" : "Back to places"}
          </Link>
        </p>
      ) : null}
      {!visitId ? (
        <div className="mt-3 overflow-hidden rounded-2xl border border-line">
          <PlaceArt slug={slug} />
          {!joinError && !paused ? <p className="bg-raised px-3 py-2 text-sm text-soft" role="status">Entering this place…</p> : null}
        </div>
      ) : (
        <div className={`room-split ${expanded ? "is-expanded" : ""} ${chatHidden ? "chat-hidden" : ""} ${peopleShown ? "people-shown" : ""}`}>
          {expanded ? (
            <div className="room-toolbar">
              <strong className="mr-auto font-display text-xl">{roomName || "Place"}</strong>
              <button type="button" className="tab" aria-pressed={peopleShown} onClick={() => setPeopleShown(!peopleShown)}>People</button>
              <button type="button" className="tab" onClick={() => { setSeenId(lastId); setChatHidden(!chatHidden); }}>
                {chatHidden ? "Show chat" : "Hide chat"}{unread ? " • New" : ""}
              </button>
              <button type="button" className="tab" autoFocus onClick={closeExpanded}>Exit expanded view</button>
              <button type="button" className="tab border border-line" onClick={() => void goLobby()}>Leave</button>
            </div>
          ) : null}
          <div className="room-main min-w-0">
          <div className="surface room-view mt-3">
            <div className="flex items-center justify-between gap-3 px-3">
              <h2 className="text-lg font-semibold">Room view</h2>
              <button
                type="button"
                aria-expanded={viewOpen}
                aria-controls="room-view"
                className="min-h-11 text-sm font-semibold underline"
                onClick={() => setViewOpen((open) => !open)}
              >
                {viewOpen ? "Hide room view" : "Show room view"}
              </button>
            </div>
            <div id="room-view" hidden={!viewOpen}>
              {viewOpen ? (
                <>
                  <Suspense fallback={<PlaceArt slug={slug} />}>
                    <PlaceSpace
                      key={slug}
                      slug={slug}
                      people={people}
                      selfId={profile.id}
                      selfAvatar={profile.avatar_key}
                      paused={helpOpen || normsOpen || selected !== null}
                    />
                  </Suspense>
                  <p className="border-t border-line px-3 py-2 text-sm text-soft">
                    Move with the arrow keys, WASD, or the direction buttons. Release to stop. Walking is only visible to you.
                  </p>
                </>
              ) : null}
            </div>
          </div>
          <div className="room-people">
          <h2 id="room-people" className="mt-5 text-lg font-semibold">People here</h2>
          <ul className="mt-2 flex gap-3 overflow-x-auto" aria-labelledby="room-people">
            {people.map((person) => (
              <li key={person.visit_id}>
                {person.user_id === profile.id ? (
                  <span className="flex w-16 flex-col items-center text-center text-xs">
                    <Avatar name={person.avatar_key} />
                    You
                    {person.listening_badge ? (
                      <span className="mt-1 text-soft">Happy to listen</span>
                    ) : null}
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    className="flex w-20 flex-col items-center break-words rounded-xl px-1 text-center text-sm underline"
                    onClick={() => {
                      setDialogError("");
                      setSelected(person);
                    }}
                  >
                    <Avatar name={person.avatar_key} />
                    {person.pseudonym}
                    {person.listening_badge ? (
                      <span className="mt-1 text-soft">Happy to listen</span>
                    ) : null}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!feedReady && !feedError ? (
            <p className="mt-2 text-sm text-soft" role="status">Loading people and messages…</p>
          ) : null}
          {feedReady && !feedError && people.every((person) => person.user_id === profile.id) ? (
            <p className="mt-2 text-sm text-soft">No one else is here yet. You can wait, try another place, or leave.</p>
          ) : null}
          {feedError ? (
            <p className="mt-4 text-danger" role="alert">
              Could not refresh this place. It keeps trying every few seconds.
            </p>
          ) : null}
          {!live ? (
            <p className="mt-4 text-soft" role="status">
              Live updates are paused. This place still checks for new messages every few seconds.
            </p>
          ) : null}
          </div>
          </div>
          <section className="room-chat surface mt-3 min-w-0 p-3">
          <h2 id="room-conversation" tabIndex={-1} className="mt-5 border-t border-line pt-4 text-lg font-semibold">Peer conversation</h2>
          <ol ref={logRef} tabIndex={0} onScroll={(event) => {
              const log = event.currentTarget;
              followRef.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
            }} className="mt-3 max-h-[45dvh] space-y-2 overflow-y-auto overscroll-contain p-1" aria-labelledby="room-conversation" aria-live="polite">
            {messages.map((message) => (
              <li
                key={message.id}
                className={`w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 ${
                  message.user_id === profile.id ? "ml-auto bg-ink text-paper" : "border border-line bg-raised"
                }`}
              >
                <span className="block text-xs font-semibold">
                  {message.user_id === profile.id ? "You" : message.pseudonym}
                </span>
                {message.body}
              </li>
            ))}
          </ol>
          {feedReady && !feedError && messages.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-3 py-3 text-sm text-soft">No messages yet. You can say hello, or just listen.</p>
          ) : null}
          {notice ? (
            <p className="mt-3" role="status">
              {notice}
            </p>
          ) : null}
          <form className="mt-3 py-2" onSubmit={onSend}>
            <label className="block">
              <span className="text-sm font-semibold">Message</span>
              <textarea
                value={draft}
                maxLength={600}
                rows={2}
                placeholder="Write to people in this place…"
                aria-describedby={draft.length >= 480 ? "message-length" : undefined}
                onChange={(event) => setDraft(event.target.value)}
                className="mt-1 block w-full rounded-xl border border-line bg-raised px-3 py-2"
              />
            </label>
            {draft.length >= 480 ? (
              <p id="message-length" className="text-sm text-soft">{draft.length} / 600</p>
            ) : null}
            {sendError ? (
              <p className="text-danger" role="alert">
                {sendError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={!draft.trim()}
              className="mt-4 min-h-11 rounded-xl bg-ink px-4 py-2 font-semibold text-paper disabled:opacity-50"
            >
              Send
            </button>
          </form>
          </section>
        </div>
      )}
      {normsOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-raised p-5" role="dialog" aria-modal="true" aria-labelledby="norms-title">
            <h2 id="norms-title" className="font-display text-2xl">How we treat each other</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {NORMS.map((line) => (
                <li key={line}>{line}</li>
              ))}
              {EXTRA[slug] ? <li>{EXTRA[slug]}</li> : null}
            </ul>
            <button
              type="button"
              className="mt-4 underline"
              onClick={() => {
                sessionStorage.setItem(`haven-norms-${slug}`, "1");
                setNormsOpen(false);
              }}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
      {selected ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-raised p-5" role="dialog" aria-modal="true" aria-labelledby="person-title">
            <h2 id="person-title" className="font-display text-2xl">{selected.pseudonym}</h2>
            {candidates.includes(selected.user_id) ? (
              <form className="mt-4 space-y-3" onSubmit={onAcknowledge}>
                <p>You can thank them for how they showed up.</p>
                <div className="flex flex-wrap gap-2">
                  {THANKS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`min-h-11 rounded-xl border px-3 py-2 ${
                        ackKind === item.id ? "border-ink bg-ink text-paper" : "border-line bg-paper"
                      }`}
                      onClick={() => setAckKind(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <label className="block">
                  <span className="font-semibold">Note, if you want</span>
                  <textarea
                    maxLength={80}
                    value={ackNote}
                    onChange={(event) => setAckNote(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-3"
                  />
                </label>
                {ackError ? (
                  <p className="text-danger" role="alert">
                    {ackError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={!ackKind}
                  className="min-h-11 rounded-xl bg-ink px-4 py-2 text-paper disabled:opacity-50"
                >
                  Thank them
                </button>
              </form>
            ) : null}
            {dialogError ? (
              <p className="mt-4 text-danger" role="alert">
                {dialogError}
              </p>
            ) : null}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="min-h-11 rounded-xl border border-danger px-4 py-2 text-danger"
                onClick={() => void onBlock()}
              >
                Block
              </button>
            </div>
            <form className="mt-4 space-y-3" onSubmit={onReport}>
              <label className="block">
                <span className="font-semibold">Report</span>
                <select
                  required
                  value={category}
                  onChange={(event) => setCategory(event.target.value as ReportCategory)}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-3"
                >
                  <option value="">Choose a reason</option>
                  {REPORTS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-semibold">Note, if you want</span>
                <textarea
                  maxLength={500}
                  value={reportNote}
                  onChange={(event) => setReportNote(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-3"
                />
              </label>
              <button type="submit" className="min-h-11 rounded-xl bg-ink px-4 py-2 text-paper">
                Send report
              </button>
            </form>
            <button
              type="button"
              className="mt-3 underline"
              onClick={() => {
                setDialogError("");
                setSelected(null);
              }}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </Screen>
  );
}
