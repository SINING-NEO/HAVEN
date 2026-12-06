import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { Screen } from "../components/Screen";
import { loadProgress } from "../lib/api";
import { useSession } from "../lib/session";
import { errorCode, type AckKind, type ProgressSnapshot } from "../lib/types";

const EMPTY: ProgressSnapshot = {
  cp: 0,
  rp: 0,
  dampened: false,
  achievements: [],
  ledger: [],
};

function thanksFor(kind: AckKind | null): string {
  if (kind === "heard") return "for listening";
  if (kind === "kindness") return "for a kindness";
  if (kind === "presence") return "for being here";
  return "";
}

function ledgerLine(entry: ProgressSnapshot["ledger"][number]): string {
  const who = entry.other_pseudonym ?? "Someone";
  const reason = thanksFor(entry.kind);
  if (entry.amount < 0) return "A moderator reversed an earlier thank-you.";
  if (entry.amount === 0 && entry.reason === "sensitive_withheld") {
    return "A thank-you was sent. It did not change progress.";
  }
  if (entry.amount === 0) return "A thank-you was sent. Today’s progress limit was already reached.";
  const detail = reason ? ` ${reason}` : "";
  if (entry.currency === "cp") {
    return `${who} thanked you${detail}. +${entry.amount} contribution.`;
  }
  return `You thanked ${who}${detail}. +${entry.amount} receptiveness.`;
}

export function Progress() {
  const { ready, profileReady, configured, session, profile } = useSession();
  const [snapshot, setSnapshot] = useState<ProgressSnapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile) return;
    let active = true;
    setLoading(true);
    loadProgress()
      .then((next) => {
        if (!active) return;
        setSnapshot(next);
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

  return (
    <Screen>
      <Link to="/lobby" className="text-sm underline">
        Places
      </Link>
      <h1 className="mt-2 font-display text-4xl">Your progress</h1>
      <p className="mt-2 text-soft">Only you can see this. It does not appear beside your name.</p>
      <ConnectionBanner context="Progress needs a connection to load." />
      {loading ? <p className="mt-4">Loading…</p> : null}
      {error ? (
        <p className="mt-4 text-danger" role="alert">
          Could not load your progress ({error}).
        </p>
      ) : null}
      {!loading && !error ? (
        <>
          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-raised p-4">
              <dt className="text-sm font-semibold text-cp">Contribution {snapshot.cp}</dt>
              <dd className="mt-1">Times someone recognised how you showed up.</dd>
            </div>
            <div className="rounded-2xl border border-line bg-raised p-4">
              <dt className="text-sm font-semibold text-garden">Receptiveness {snapshot.rp}</dt>
              <dd className="mt-1">Times you recognised someone else.</dd>
            </div>
          </dl>
          {snapshot.dampened ? (
            <p className="mt-4 text-soft">
              New accounts build progress slowly. This limits fake accounts.
            </p>
          ) : null}
          <h2 className="mt-8 font-semibold">Recent thank-yous</h2>
          {snapshot.ledger.length === 0 ? (
            <p className="mt-2 text-soft">
              Nothing here yet. Progress changes only when someone sends a thank-you, or you
              send one. A long story does not add to it.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {snapshot.ledger.map((entry) => (
                <li key={entry.id} className="rounded-xl bg-raised px-3 py-2">
                  {ledgerLine(entry)}
                </li>
              ))}
            </ul>
          )}
          <h2 className="mt-8 font-semibold">Milestones</h2>
          {snapshot.achievements.length === 0 ? (
            <p className="mt-2 text-soft">Milestones you have reached will show up here.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {snapshot.achievements.map((item) => (
                <li key={item.key} className="rounded-xl border border-line px-3 py-3">
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-soft">{item.body}</p>
                </li>
              ))}
            </ul>
          )}
          <Link to="/progress/how" className="mt-6 inline-block underline">
            How progress works
          </Link>
        </>
      ) : null}
    </Screen>
  );
}
