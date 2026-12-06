import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Screen } from "../components/Screen";
import {
  freezePoints,
  loadStaffQueue,
  readBalances,
  markReport,
  restoreEarning,
  reverseAcknowledgement,
} from "../lib/api";
import { useSession } from "../lib/session";
import { errorCode, type MyReport, type StaffQueue } from "../lib/types";

const EMPTY: StaffQueue = { reports: [], safety: [], acknowledgements: [] };

export function Staff() {
  const { ready, profileReady, configured, session, profile, isStaff } = useSession();
  const [queue, setQueue] = useState<StaffQueue>(EMPTY);
  const [error, setError] = useState("");
  const [balances, setBalances] = useState<Record<string, { cp: number; rp: number }>>({});

  useEffect(() => {
    if (!isStaff) return;
    const load = () =>
      loadStaffQueue()
        .then(setQueue)
        .catch((caught) => setError(errorCode(caught)));
    void load();
    const timer = window.setInterval(() => void load(), 10000);
    return () => window.clearInterval(timer);
  }, [isStaff]);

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
      <h1 className="mt-2 font-display text-4xl">Moderator queue</h1>
      {!isStaff ? (
        <p className="mt-4">This page is for moderators.</p>
      ) : (
        <>
          <p className="mt-2 text-soft">
            You are here to enforce the room rules. This queue is not a counselling shift.
          </p>
          {error ? (
            <p className="mt-3 text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <h2 className="mt-6 font-semibold">Reports</h2>
          <ul className="mt-2 space-y-3">
            {queue.reports.map((report) => (
              <li key={report.id} className="rounded-2xl border border-line bg-raised p-4">
                <p className="font-semibold">
                  {report.category} · {report.status}
                </p>
                <p className="text-sm text-soft">
                  {report.reporter_pseudonym ?? "Someone"} reported{" "}
                  {report.reported_pseudonym ?? "someone"}
                </p>
                {report.message_body ? <p className="mt-2">{report.message_body}</p> : null}
                {report.details ? <p className="mt-2 text-soft">{report.details}</p> : null}
                {report.reported_user_id ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-xl border border-line px-3 py-2 text-sm"
                      onClick={() =>
                        void readBalances(report.reported_user_id!).then((row) =>
                          setBalances((current) => ({
                            ...current,
                            [report.reported_user_id!]: { cp: row.cp, rp: row.rp },
                          })),
                        )
                      }
                    >
                      Review private progress
                    </button>
                    {balances[report.reported_user_id] ? (
                      <p className="text-sm text-soft">
                        Contribution {balances[report.reported_user_id].cp}, receptiveness{" "}
                        {balances[report.reported_user_id].rp}. This is not a ranking.
                      </p>
                    ) : null}
                    <button
                      type="button"
                      className="rounded-xl border border-line px-3 py-2 text-sm"
                      onClick={() =>
                        void freezePoints(report.reported_user_id!, "Queue review").then(() =>
                          loadStaffQueue().then(setQueue),
                        )
                      }
                    >
                      Freeze points
                    </button>
                    <button
                      type="button"
                      className="rounded-xl border border-line px-3 py-2 text-sm"
                      onClick={() =>
                        void restoreEarning(report.reported_user_id!, "Queue review").then(() =>
                          loadStaffQueue().then(setQueue),
                        )
                      }
                    >
                      Restore earning
                    </button>
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(["in_review", "action_taken", "no_action"] as MyReport["status"][]).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        className="rounded-xl border border-line px-3 py-2 text-sm"
                        onClick={() =>
                          void markReport(report.id, status).then(() => loadStaffQueue().then(setQueue))
                        }
                      >
                        {status.replaceAll("_", " ")}
                      </button>
                    ),
                  )}
                </div>
              </li>
            ))}
          </ul>
          {queue.reports.length === 0 ? <p className="mt-2 text-soft">No reports.</p> : null}
          <h2 className="mt-6 font-semibold">Safety events</h2>
          <ul className="mt-2 space-y-3">
            {queue.safety.map((event) => (
              <li key={event.id} className="rounded-2xl border border-line bg-raised p-4">
                <p className="font-semibold">
                  {event.action_taken} · {event.pseudonym}
                </p>
                <p className="text-sm text-soft">
                  {event.source} · {event.severity}
                </p>
                {event.excerpt ? <p className="mt-2">{event.excerpt}</p> : null}
              </li>
            ))}
          </ul>
          {queue.safety.length === 0 ? <p className="mt-2 text-soft">No safety events.</p> : null}
          <h2 className="mt-6 font-semibold">Recent thank-yous</h2>
          <ul className="mt-2 space-y-3">
            {(queue.acknowledgements ?? []).map((item) => (
              <li key={item.id} className="rounded-2xl border border-line bg-raised p-4">
                <p>
                  {item.giver_pseudonym} thanked {item.receiver_pseudonym}
                  {item.reversed ? " · reversed" : ""}
                </p>
                {item.reversed ? null : (
                  <button
                    type="button"
                    className="mt-3 rounded-xl border border-line px-3 py-2 text-sm"
                    onClick={() =>
                      void reverseAcknowledgement(item.id, "harassment").then(() =>
                        loadStaffQueue().then(setQueue),
                      )
                    }
                  >
                    Reverse
                  </button>
                )}
              </li>
            ))}
          </ul>
          {(queue.acknowledgements ?? []).length === 0 ? (
            <p className="mt-2 text-soft">No thank-yous yet.</p>
          ) : null}
        </>
      )}
    </Screen>
  );
}
