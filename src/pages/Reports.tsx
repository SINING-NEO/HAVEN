import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Screen } from "../components/Screen";
import { loadMyReports } from "../lib/api";
import { useSession } from "../lib/session";
import type { MyReport } from "../lib/types";

export function Reports() {
  const { ready, profileReady, configured, session, profile } = useSession();
  const [reports, setReports] = useState<MyReport[]>([]);

  useEffect(() => {
    if (!profile) return;
    loadMyReports()
      .then(setReports)
      .catch(() => setReports([]));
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
      <h1 className="mt-2 font-display text-4xl">Your reports</h1>
      <p className="mt-2 text-soft">You can see the status. Staff notes stay private.</p>
      {reports.length === 0 ? <p className="mt-6">No reports yet.</p> : null}
      <ul className="mt-4 space-y-3">
        {reports.map((report) => (
          <li key={report.id} className="rounded-2xl border border-line bg-raised p-4">
            <span className="font-semibold">{report.category.replaceAll("_", " ")}</span>
            <span className="mt-1 block text-soft">{report.status.replaceAll("_", " ")}</span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
