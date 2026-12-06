import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { PlaceArt } from "../components/PlaceArt";
import { Screen } from "../components/Screen";
import { loadLobby } from "../lib/api";
import { useSession } from "../lib/session";
import { errorCode, type LobbyRoom } from "../lib/types";

const accents: Record<string, string> = {
  cafe: "border-cafe",
  garden: "border-garden",
  lounge: "border-lounge",
  study: "border-study",
  campfire: "border-campfire",
};

export function Lobby() {
  const { ready, profileReady, configured, session, profile, isStaff, signOut } =
    useSession();
  const [rooms, setRooms] = useState<LobbyRoom[] | null>(null);
  const [error, setError] = useState("");
  const suggested = sessionStorage.getItem("haven-suggestion");

  useEffect(() => {
    if (!profile) return;
    let active = true;
    loadLobby()
      .then((next) => {
        if (!active) return;
        setRooms(next);
        setError("");
      })
      .catch((caught) => {
        if (active) setError(errorCode(caught));
      });
    return () => {
      active = false;
    };
  }, [profile]);

  if (!ready || !profileReady) {
    return (
      <Screen>
        <p>Loading…</p>
      </Screen>
    );
  }
  if (!configured || !session) return <Navigate to="/enter" replace />;
  if (!profile) return <Navigate to="/name" replace />;

  const cohortClosed = rooms?.some((room) => room.cohort_closed) ?? false;

  return (
    <Screen>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-soft">Places</p>
          <h1 className="font-display text-4xl">Pick a place</h1>
        </div>
        <Link to="/cafe" className="min-h-11 rounded-xl border border-line bg-raised px-3 py-2">
          Cafe
        </Link>
      </div>
      <p className="mt-3 text-soft">You only see seats in your own age group. You can pick any place.</p>
      {suggested ? (
        <p className="mt-3 text-soft">A place was suggested from a choice you kept. It is not the only door.</p>
      ) : null}
      <ConnectionBanner context="Places need a connection to show who is here." />
      {cohortClosed ? (
        <p className="mt-4 rounded-xl bg-warn/10 px-3 py-3" role="status">
          Rooms for ages 15–17 are closed until the guardian step is turned on.
          The Cafe is still here, and Help is still here.
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 text-danger" role="alert">
          Could not load places ({error}).
        </p>
      ) : null}
      {rooms === null && !error ? <p className="mt-6">Loading…</p> : null}
      {rooms !== null && rooms.length === 0 && !error ? (
        <p className="mt-6 text-soft">No places are published right now. The Cafe is still open.</p>
      ) : null}
      <ul className="mt-6 space-y-3">
        {(rooms ?? []).map((room) => (
          <li key={room.slug}>
            {room.is_open ? (
              <Link
                to={`/room/${room.slug}`}
                className={`block rounded-2xl border-l-4 border border-line bg-raised p-4 ${accents[room.slug] ?? ""}`}
              >
                <div className="mb-3 overflow-hidden rounded-xl">
                  <PlaceArt slug={room.slug} />
                </div>
                {suggested === room.slug ? (
                  <span className="mb-2 block text-sm font-semibold text-cafe">Suggested for you</span>
                ) : null}
                <span className="font-display text-2xl">{room.name}</span>
                <span className="mt-1 block text-soft">{room.purpose}</span>
                <span className="mt-2 block text-sm">
                  {room.seats_taken} of {room.capacity} here
                </span>
              </Link>
            ) : (
              <div
                className={`rounded-2xl border border-line bg-paper p-4 opacity-80 ${accents[room.slug] ?? ""} border-l-4`}
              >
                <div className="mb-3 overflow-hidden rounded-xl">
                  <PlaceArt slug={room.slug} />
                </div>
                <span className="font-display text-2xl">{room.name}</span>
                <span className="mt-1 block text-soft">{room.purpose}</span>
                <span className="mt-2 block text-sm font-semibold text-warn">Closed</span>
                {room.cohort_closed ? null : (
                  <span className="mt-1 block text-sm text-soft">
                    {room.next_opens
                      ? `Next opening ${new Date(room.next_opens).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}.`
                      : "No upcoming opening is published."}
                  </span>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <Link className="underline" to="/settings">
          Settings
        </Link>
        <Link className="underline" to="/progress">
          Your progress
        </Link>
        <Link className="underline" to="/reports">
          Your reports
        </Link>
        {isStaff ? (
          <Link className="underline" to="/staff">
            Moderator queue
          </Link>
        ) : null}
        <button type="button" className="underline" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </Screen>
  );
}
