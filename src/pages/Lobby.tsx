import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { Screen } from "../components/Screen";
import { loadLobby } from "../lib/api";
import { useSession } from "../lib/session";
import type { LobbyRoom } from "../lib/types";

const accents: Record<string, string> = {
  cafe: "border-t-cafe",
  garden: "border-t-garden",
  lounge: "border-t-lounge",
  study: "border-t-study",
  campfire: "border-t-campfire",
};

const secondary = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-raised px-3 py-2 text-sm font-semibold hover:border-soft";
const accountLink = "inline-flex min-h-11 min-w-11 items-center rounded-lg px-3 py-2 text-sm underline decoration-line underline-offset-4 hover:decoration-ink";

function availability(room: LobbyRoom) {
  if (room.cohort_closed) return "cohort";
  if (room.seats_taken >= room.capacity) return "full";
  return room.is_open ? "open" : "unavailable";
}

const unavailableLabels = {
  cohort: "Closed for your age group",
  full: "No free seats",
  unavailable: "Not open now",
};

function PlaceCard({ room, suggested }: { room: LobbyRoom; suggested: boolean }) {
  const state = availability(room);
  const free = room.capacity - room.seats_taken;
  const next = room.next_opens && state !== "cohort" && state !== "open" ? new Date(room.next_opens) : null;
  const base = `flex h-full min-h-11 flex-row items-start gap-3 sm:flex-col sm:items-stretch rounded-2xl border border-t-4 border-line p-3 shadow-md shadow-ink/5 ${accents[room.slug] ?? ""}`;
  const content = (
    <>
      <img src={`/covers/${room.slug}.svg`} alt="" width="400" height="300" className="cover h-32 w-28 shrink-0 sm:h-auto sm:w-full sm:aspect-[4/3]" />
      <div className="flex min-w-0 flex-1 flex-col self-stretch">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="font-display text-xl leading-tight">{room.name}</h3>
          {room.slug === "cafe" ? <span className="text-sm text-soft">Peer room</span> : null}
        </div>
        <p className="mt-1 leading-snug text-soft">{room.purpose}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className={state === "open" ? "font-semibold text-good" : "font-semibold text-warn"}>
            {state === "open" ? `${free} ${free === 1 ? "seat" : "seats"} free` : unavailableLabels[state]}
          </span>
          {suggested ? (
            <span className="rounded-full bg-study/10 px-2 py-0.5 font-semibold text-study">Suggested for you</span>
          ) : null}
        </div>
        {next && !Number.isNaN(next.getTime()) ? (
          <p className="mt-1 text-sm text-soft">
            Next scheduled window:{" "}
            <time dateTime={next.toISOString()}>
              {next.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </time>
          </p>
        ) : null}
      {state === "open" ? <span aria-hidden="true" className="mt-2 flex min-h-11 items-center justify-center rounded-xl bg-ink font-semibold text-paper sm:mt-auto">Join room</span> : null}
      </div>
    </>
  );

  return state === "open" ? (
    <Link to={`/room/${room.slug}`} className={`${base} bg-raised hover:border-good`}>{content}</Link>
  ) : (
    <div className={`${base} bg-raised`}>{content}</div>
  );
}

function PlaceGroup({ title, rooms, suggested }: { title: string; rooms: LobbyRoom[]; suggested: string | null }) {
  return (
    <section aria-label={title} className="mt-5">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span aria-hidden="true" className="rounded-full bg-ink/5 px-2 text-sm text-soft">{rooms.length}</span>
      </div>
      <ul className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((room) => (
          <li key={room.slug}>
            <PlaceCard room={room} suggested={room.slug === suggested} />
          </li>
        ))}
      </ul>
    </section>
  );
}

type Directory = { state: "loading" | "error" } | { state: "ready"; rooms: LobbyRoom[] };

function RoomDirectory({ accountId }: { accountId: string }) {
  const [directory, setDirectory] = useState<Directory>({ state: "loading" });
  const [revision, setRevision] = useState(0);
  const suggested = sessionStorage.getItem(`haven-suggestion:${accountId}`);

  useEffect(() => {
    let active = true;
    loadLobby().then(
      (rooms) => { if (active) setDirectory({ state: "ready", rooms }); },
      () => { if (active) setDirectory({ state: "error" }); },
    );
    return () => { active = false; };
  }, [revision]);

  const rooms = directory.state === "ready" ? directory.rooms : [];
  const open = rooms.filter((room) => availability(room) === "open");
  const unavailable = rooms.filter((room) => availability(room) !== "open");
  const cohortClosed = rooms.length > 0 && rooms.every((room) => room.cohort_closed);
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-3">
        <p className="text-sm font-semibold text-soft">Peer room availability</p>
        <button
          type="button"
          className={`${secondary} disabled:text-soft`}
          disabled={directory.state === "loading"}
          onClick={() => {
            setDirectory({ state: "loading" });
            setRevision((value) => value + 1);
          }}
        >
          {directory.state === "error" ? "Try again" : "Refresh places"}
        </button>
      </div>
      <ConnectionBanner context="Connect again to refresh the list of places." />
      {directory.state === "loading" ? <p className="mt-3 text-soft" role="status">Checking which places have a seat…</p> : null}
      {directory.state === "error" ? (
        <p className="mt-3 rounded-xl bg-warn/10 p-3" role="alert">
          We couldn’t check the seats just now. Try again when you’re ready.
        </p>
      ) : null}
      {directory.state === "ready" && !open.length ? (
        <p className="mt-3 rounded-xl border border-line bg-raised p-3" role="status">
          {cohortClosed ? "Peer rooms are closed for your age group right now."
            : rooms.length ? "No peer rooms are open right now." : "No peer rooms are listed right now."}
          {" "}You can visit the Cafe host or open Help.
        </p>
      ) : null}
      {rooms.some((room) => room.slug === suggested) ? (
        <p className="mt-3 text-sm text-soft">Your suggestion comes from a choice you kept with the Cafe host.</p>
      ) : null}
      {open.length ? <PlaceGroup title="Open now" rooms={open} suggested={suggested} /> : null}
      {unavailable.length ? <PlaceGroup title="Currently unavailable" rooms={unavailable} suggested={suggested} /> : null}
    </>
  );
}

export function Lobby() {
  const { ready, profileReady, configured, session, profile, isStaff, signOut } = useSession();
  if (!ready || !profileReady || (profile && session && profile.id !== session.user.id)) {
    return <Screen><p role="status">Getting your places ready…</p></Screen>;
  }
  if (!configured || !session) return <Navigate to="/enter" replace />;
  if (!profile) return <Navigate to="/name" replace />;

  const canBrowse = profile.status === "active" || profile.status === "points_frozen";
  return (
    <Screen wide>
      <header>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-soft">Places</p>
            <h1 className="font-display text-4xl">Pick a place</h1>
          </div>
          <Link to="/cafe" className={secondary}>Cafe host</Link>
        </div>
        {canBrowse && <p className="mt-3 text-soft">Seats shown are for your age group only. You can pick any place.</p>}
      </header>
      {canBrowse
        ? <RoomDirectory key={`${profile.id}:${profile.age_band}`} accountId={profile.id} />
        : <p className="entry-card mt-5" role="status">Peer places are paused on this account. You can still use Help.</p>}
      <nav aria-label="Your account" className="mt-7 border-t border-line pt-3">
        <p className="text-sm font-semibold text-soft">Your account</p>
        <div className="-ml-3 flex flex-wrap">
          <Link className={accountLink} to="/settings">Settings</Link>
          <Link className={accountLink} to="/progress">Your progress</Link>
          <Link className={accountLink} to="/reports">Your reports</Link>
          {isStaff ? <Link className={accountLink} to="/staff">Moderator queue</Link> : null}
          <button type="button" className={accountLink} onClick={() => void signOut()}>Sign out</button>
        </div>
      </nav>
    </Screen>
  );
}
