// Live two-account check against the LOCAL Supabase stack only.
// Real sign-in, real PostgREST RLS, real Realtime. Three dedicated test accounts
// (p6-live-*@haven.local) are created on first run and reused. Their room rows,
// reports, and blocks are removed before and after each run with the local
// database owner through `docker exec`, so nothing else is touched.
//
//   node scripts/phase6-live-check.mjs
//
// Requires .env.local with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, and the
// supabase_db_HAVEN container. Refuses to run against a non-local URL.

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("="))
    .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()]),
);
const url = env.VITE_SUPABASE_URL;
const anon = env.VITE_SUPABASE_ANON_KEY;
const host = new URL(url).hostname;
if (host !== "127.0.0.1" && host !== "localhost") {
  console.error(`Refusing to run against ${host}. This check is for the local stack only.`);
  process.exit(2);
}

const PASSWORD = "haven-local-only";
const CONSENTS = ["terms", "privacy", "community_norms", "safety_review"].map((key) => ({
  document_key: key,
  document_version: "test",
}));
const ACCOUNTS = {
  a: { email: "p6-live-a@haven.local", name: "Live Wren", avatar: "harbor", band: "y18_25" },
  b: { email: "p6-live-b@haven.local", name: "Live Rook", avatar: "kettle", band: "y18_25" },
  teen: { email: "p6-live-teen@haven.local", name: "Live Lark", avatar: "moss", band: "y15_17" },
};

function sql(statement) {
  return execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_HAVEN", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qtA", "-c", statement],
    { encoding: "utf8" },
  ).trim();
}

function cleanup() {
  const emails = Object.values(ACCOUNTS).map((a) => `'${a.email}'`).join(", ");
  sql(`
    with ids as (select id from auth.users where email in (${emails}))
    , r as (delete from public.reports where reporter_id in (select id from ids) or reported_user_id in (select id from ids))
    , b as (delete from public.blocks where blocker_id in (select id from ids) or blocked_id in (select id from ids))
    , s as (delete from public.staff_roles where user_id in (select id from ids))
    select 1;
    delete from public.safety_events where user_id in (select id from auth.users where email in (${emails}));
    delete from public.messages where user_id in (select id from auth.users where email in (${emails}));
    delete from public.room_visits where user_id in (select id from auth.users where email in (${emails}));
    update public.profiles set status = 'active'
    where id in (select id from auth.users where email in (${emails}));
  `);
}

async function account(key) {
  const spec = ACCOUNTS[key];
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  let { data, error } = await client.auth.signInWithPassword({ email: spec.email, password: PASSWORD });
  if (error) {
    ({ data, error } = await client.auth.signUp({ email: spec.email, password: PASSWORD }));
    if (error || !data.session) throw new Error(`could not create ${spec.email}: ${error?.message ?? "no session"}`);
  }
  const uid = data.user.id;
  const { data: profile } = await client.from("profiles").select("id").eq("id", uid).maybeSingle();
  if (!profile) {
    const { error: onboardError } = await client.rpc("complete_onboarding", {
      p_pseudonym: spec.name,
      p_avatar_key: spec.avatar,
      p_age_band: spec.band,
      p_consents: CONSENTS,
    });
    if (onboardError) throw new Error(`onboarding ${spec.email}: ${onboardError.message}`);
  }
  return { client, uid, name: spec.name };
}

const results = [];
let savedGardenWindows = "[]";

function restoreGardenWindows() {
  if (!savedGardenWindows || savedGardenWindows === "[]") return;
  sql(
    `insert into public.room_windows select * from json_populate_recordset(null::public.room_windows, $j$${savedGardenWindows}$j$);`,
  );
}
function record(id, scenario, ok, detail) {
  results.push({ id, scenario, status: ok ? "VERIFIED" : "FAILED", detail });
  console.log(`${ok ? "VERIFIED" : "FAILED  "} ${id} ${scenario}${detail ? ` — ${detail}` : ""}`);
}

async function rpc(who, fn, args = {}) {
  const { data, error } = await who.client.rpc(fn, args);
  return { data, error: error ? error.message : null, code: error?.code ?? null };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  cleanup();
  const a = await account("a");
  const b = await account("b");
  const teen = await account("teen");
  const { data: room } = await a.client.from("rooms").select("id").eq("slug", "lounge").single();
  const lounge = room.id;

  const lobby = await rpc(a, "lobby_rooms");
  const loungeOpen = lobby.data?.find((r) => r.slug === "lounge")?.is_open;
  if (!loungeOpen) {
    console.log("BLOCKED  The Lounge has no open window right now. Nothing else can be checked live.");
    process.exit(3);
  }

  const joinA = await rpc(a, "join_room", { p_slug: "lounge", p_listening_badge: false });
  const joinB = await rpc(b, "join_room", { p_slug: "lounge", p_listening_badge: false });
  record("L1", "Two 18–25 accounts enter the same open room", !joinA.error && !joinB.error, joinA.error ?? joinB.error);
  let visitA = joinA.data?.visit_id;
  let visitB = joinB.data?.visit_id;

  const presA = await rpc(a, "list_room_presence", { p_room: lounge });
  const presB = await rpc(b, "list_room_presence", { p_room: lounge });
  record(
    "L2",
    "Each account sees both seats",
    presA.data?.some((p) => p.user_id === b.uid) && presB.data?.some((p) => p.user_id === a.uid),
  );

  const heardB = [];
  const heardTeen = [];
  const statusB = [];
  const chB = b.client
    .channel(`p6-b-${Date.now()}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${lounge}` }, (p) =>
      heardB.push(p.new.id),
    )
    .subscribe((status) => statusB.push(status));
  const chTeen = teen.client
    .channel(`p6-t-${Date.now()}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${lounge}` }, (p) =>
      heardTeen.push(p.new.id),
    )
    .subscribe();
  for (let i = 0; i < 40 && !statusB.includes("SUBSCRIBED"); i++) await wait(250);
  await wait(500);

  const sent = await rpc(a, "send_room_message", { p_visit: visitA, p_body: "Live check hello from Wren." });
  const messageId = sent.data?.message_id;
  for (let i = 0; i < 40 && !heardB.includes(messageId); i++) await wait(250);
  const listB = await rpc(b, "list_room_messages", { p_room: lounge });
  record("L3a", "Message appears for the other account (RPC)", listB.data?.some((m) => m.id === messageId));
  record("L3b", "Message arrives over Realtime for the other account", heardB.includes(messageId), `channel: ${statusB.join(" > ")}`);
  await wait(1500);
  record("L3c", "15–17 account receives no Realtime event for the 18–25 message", !heardTeen.includes(messageId));

  await rpc(b, "leave_room", { p_visit: visitB });
  const afterLeave = await rpc(a, "list_room_presence", { p_room: lounge });
  const stillSends = await rpc(a, "send_room_message", { p_visit: visitA, p_body: "Still here after Rook left." });
  record(
    "L4",
    "One account leaving removes it from presence and does not disconnect the other",
    !afterLeave.data?.some((p) => p.user_id === b.uid) && !stillSends.error,
    stillSends.error,
  );

  await rpc(b, "join_room", { p_slug: "lounge", p_listening_badge: false });
  const again = await rpc(b, "join_room", { p_slug: "lounge", p_listening_badge: false });
  visitB = again.data?.visit_id;
  const { data: openB } = await b.client.from("room_visits").select("id").eq("user_id", b.uid).is("left_at", null);
  record("L5", "Joining twice (refresh / second tab) leaves one open visit", openB?.length === 1, `open visits: ${openB?.length}`);

  // Garden is a closed room for this check. A dev database may schedule it, so
  // its windows are removed here and restored exactly in the finally block.
  savedGardenWindows = sql(
    "select coalesce(json_agg(w), '[]'::json) from public.room_windows w join public.rooms r on r.id = w.room_id where r.slug = 'garden';",
  );
  sql("delete from public.room_windows where room_id = (select id from public.rooms where slug = 'garden');");
  const garden = await rpc(a, "join_room", { p_slug: "garden", p_listening_badge: false });
  record("L6", "A closed room rejects a direct join_room call", garden.error === "outside_window", garden.error);

  const teenJoin = await rpc(teen, "join_room", { p_slug: "lounge", p_listening_badge: false });
  const teenPres = await rpc(teen, "list_room_presence", { p_room: lounge });
  const teenMsgs = await rpc(teen, "list_room_messages", { p_room: lounge });
  const { data: teenRows } = await teen.client.from("messages").select("id").eq("room_id", lounge);
  const { data: teenVisits } = await teen.client.from("room_visits").select("id").eq("room_id", lounge);
  const { data: teenProfiles } = await teen.client.from("profiles").select("id, pseudonym");
  const teenLobby = await rpc(teen, "lobby_rooms");
  record("L7a", "15–17 join of an 18–25 room is refused (rooms closed for 15–17)", teenJoin.error === "cohort_closed", teenJoin.error);
  record(
    "L7b",
    "15–17 account sees no 18–25 presence, messages, visits, or pseudonyms",
    (teenPres.data ?? []).length === 0 &&
      (teenMsgs.data ?? []).length === 0 &&
      (teenRows ?? []).length === 0 &&
      (teenVisits ?? []).length === 0 &&
      (teenProfiles ?? []).every((p) => p.id === teen.uid),
  );
  record(
    "L7c",
    "15–17 lobby does not count 18–25 seats",
    teenLobby.data?.find((r) => r.slug === "lounge")?.seats_taken === 0,
  );

  const { data: balances } = await a.client.from("point_balances").select("user_id");
  const { data: ledger } = await a.client.from("point_ledger").select("user_id");
  const readBal = await rpc(a, "staff_read_balances", { p_user: b.uid });
  const readQueue = await rpc(a, "staff_list_queue");
  const { error: reportsTable } = await a.client.from("reports").select("id").limit(1);
  record(
    "L8",
    "Another account's progress, balances, and the staff queue are not readable",
    (balances ?? []).every((r) => r.user_id === a.uid) &&
      (ledger ?? []).every((r) => r.user_id === a.uid) &&
      readBal.error === "not_staff" &&
      readQueue.error === "not_staff" &&
      reportsTable?.code === "42501",
    `staff_read_balances: ${readBal.error}; staff_list_queue: ${readQueue.error}; reports table: ${reportsTable?.code}`,
  );

  const { error: prefError } = await a.client.from("room_visits").select("preference_at_entry").eq("user_id", b.uid);
  const { data: visible } = await a.client.from("room_visits").select("id, listening_badge").eq("user_id", b.uid).is("left_at", null);
  record(
    "L9",
    "Roommates see a seat but not the private entry preference",
    prefError?.code === "42501" && (visible ?? []).length === 1,
    prefError?.code,
  );

  await rpc(b, "send_room_message", { p_visit: visitB, p_body: "Rook says hello." });
  const block1 = await rpc(a, "block_user", { p_blocked: b.uid });
  const block2 = await rpc(a, "block_user", { p_blocked: b.uid });
  const bSeesA = await rpc(b, "list_room_presence", { p_room: lounge });
  const aSeesB = await rpc(a, "list_room_presence", { p_room: lounge });
  const aMsgs = await rpc(a, "list_room_messages", { p_room: lounge });
  const { data: bBlocks } = await b.client.from("blocks").select("*");
  const bList = await rpc(b, "list_my_blocks");
  record(
    "L10a",
    "Block hides both people from each other, repeats safely, and is not visible to the blocked account",
    !block1.error &&
      !block2.error &&
      !bSeesA.data?.some((p) => p.user_id === a.uid) &&
      !aSeesB.data?.some((p) => p.user_id === b.uid) &&
      !aMsgs.data?.some((m) => m.user_id === b.uid) &&
      (bBlocks ?? []).length === 0 &&
      (bList.data ?? []).length === 0,
  );
  await rpc(a, "unblock_user", { p_blocked: b.uid });
  const afterUnblock = await rpc(a, "list_room_presence", { p_room: lounge });
  record("L10b", "Unblock restores presence", afterUnblock.data?.some((p) => p.user_id === b.uid));

  const bMsg = (await rpc(a, "list_room_messages", { p_room: lounge })).data?.find((m) => m.user_id === b.uid);
  const report = await rpc(a, "report_user", {
    p_reported: b.uid,
    p_category: "spam",
    p_details: "phase6 live check",
    p_message: bMsg?.id ?? null,
    p_room: lounge,
  });
  sql(`insert into public.staff_roles (user_id, note) values ('${a.uid}', 'phase6 live check') on conflict do nothing;`);
  const queue = await rpc(a, "staff_list_queue");
  sql(`delete from public.staff_roles where user_id = '${a.uid}';`);
  const item = queue.data?.reports?.find((r) => r.id === report.data);
  const bReports = await rpc(b, "list_my_reports");
  record(
    "L11",
    "Report reaches the staff queue with details and the linked message; the reported account cannot see it",
    !report.error &&
      item?.details === "phase6 live check" &&
      item?.message_body === "Rook says hello." &&
      (bReports.data ?? []).length === 0,
    report.error,
  );

  sql(`update public.profiles set status = 'cohort_review' where id = '${b.uid}';`);
  const beat = await rpc(b, "heartbeat_visit", { p_visit: visitB });
  const aView = await rpc(a, "list_room_presence", { p_room: lounge });
  const bRead = await rpc(b, "list_room_messages", { p_room: lounge });
  const bRejoin = await rpc(b, "join_room", { p_slug: "lounge", p_listening_badge: false });
  record(
    "L12",
    "An account moved to age review loses its seat, reading, and rejoin at once",
    beat.error === "not_active" &&
      !aView.data?.some((p) => p.user_id === b.uid) &&
      (bRead.data ?? []).length === 0 &&
      bRejoin.error === "not_active",
    `heartbeat: ${beat.error}; rejoin: ${bRejoin.error}`,
  );

  await b.client.removeChannel(chB);
  await teen.client.removeChannel(chTeen);
  await rpc(a, "leave_room", { p_visit: visitA });
}

try {
  await main();
} catch (error) {
  console.error(`ERROR ${error.message}`);
  results.push({ id: "run", status: "FAILED", detail: error.message });
} finally {
  cleanup();
  restoreGardenWindows();
}
const failed = results.filter((r) => r.status !== "VERIFIED").length;
console.log(`\n${results.length - failed} verified, ${failed} failed`);
process.exit(failed ? 1 : 0);
