import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Screen } from "../components/Screen";
import { deleteMyAccount, exportMyData, listMyBlocks, unblockUser } from "../lib/api";
import { useSession } from "../lib/session";
import { errorCode } from "../lib/types";

export function Settings() {
  const { ready, profileReady, configured, session, profile, signOut } = useSession();
  const [blocks, setBlocks] = useState<Array<{ blocked_id: string; pseudonym: string }>>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    listMyBlocks()
      .then((rows) => {
        if (active) setBlocks(rows);
      })
      .catch((caught) => {
        if (active) setError(errorCode(caught));
      });
    return () => {
      active = false;
    };
  }, [profile]);

  async function download() {
    setError("");
    setBusy(true);
    try {
      const data = await exportMyData();
      const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "haven-data.json";
      link.click();
      URL.revokeObjectURL(url);
      setNotice("Your copy downloaded. It stays on this device.");
    } catch (caught) {
      setError(errorCode(caught));
    } finally {
      setBusy(false);
    }
  }

  async function removeAccount() {
    setError("");
    setBusy(true);
    try {
      await deleteMyAccount();
      await signOut();
    } catch (caught) {
      setError(errorCode(caught));
      setBusy(false);
    }
  }

  async function unblock(userId: string) {
    setError("");
    try {
      await unblockUser(userId);
      setBlocks((current) => current.filter((row) => row.blocked_id !== userId));
    } catch (caught) {
      setError(errorCode(caught));
    }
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

  return (
    <Screen>
      <Link to="/lobby" className="text-sm underline">
        Places
      </Link>
      <h1 className="mt-2 border-b-4 border-double border-line pb-2 font-display text-4xl">Settings</h1>
      <p className="mt-2 text-soft">
        Downloading gives you your name, messages, and Cafe conversation. Deleting removes your
        name and the words you wrote. Safety records can be kept without your name.
      </p>
      {error ? (
        <p className="mt-4 text-danger" role="alert">
          That didn’t work ({error}).
        </p>
      ) : null}
      {notice ? (
        <p className="mt-4" role="status">
          {notice}
        </p>
      ) : null}
      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          className="min-h-11 rounded-xl border border-line bg-raised px-4 py-3 text-left font-semibold"
          disabled={busy}
          onClick={() => void download()}
        >
          Download my data
        </button>
        <button
          type="button"
          className="min-h-11 rounded-xl border border-line px-4 py-3 text-left"
          onClick={() => void signOut()}
        >
          Sign out
        </button>
      </div>
      <h2 className="mt-8 font-display text-2xl">People you blocked</h2>
      {blocks.length === 0 ? (
        <p className="mt-2 text-soft">No one is blocked.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {blocks.map((row) => (
            <li key={row.blocked_id} className="flex items-center justify-between gap-3">
              <span>{row.pseudonym}</span>
              <button type="button" className="min-h-11 underline" onClick={() => void unblock(row.blocked_id)}>
                Unblock
              </button>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-8 font-display text-2xl">Delete this account</h2>
      {confirming ? (
        <div className="mt-3 rounded-2xl border border-danger/40 bg-raised p-4">
          <p>This removes your name and the messages you wrote. It cannot be undone.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-11 rounded-xl bg-danger px-4 py-2 font-semibold text-paper"
              disabled={busy}
              onClick={() => void removeAccount()}
            >
              Delete now
            </button>
            <button
              type="button"
              className="min-h-11 rounded-xl border border-line px-4 py-2"
              onClick={() => setConfirming(false)}
            >
              Keep my account
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="mt-3 min-h-11 rounded-xl border border-danger px-4 py-2 text-danger"
          onClick={() => setConfirming(true)}
        >
          Delete my account
        </button>
      )}
    </Screen>
  );
}
