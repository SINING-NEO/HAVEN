import { supabase } from "./supabase";
import type {
  AgeBand,
  LobbyRoom,
  MyReport,
  Presence,
  Profile,
  ReportCategory,
  RoomMessage,
  AckKind,
  AckResult,
  BaristaMessage,
  BaristaTurn,
  InteractionPreference,
  ProgressSnapshot,
  SendResult,
  StaffQueue,
} from "./types";

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error("not_configured");
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function completeOnboarding(input: {
  pseudonym: string;
  avatarKey: string;
  ageBand: AgeBand;
  consents: { document_key: string; document_version: string }[];
}): Promise<Profile> {
  return call<Profile>("complete_onboarding", {
    p_pseudonym: input.pseudonym,
    p_avatar_key: input.avatarKey,
    p_age_band: input.ageBand,
    p_consents: input.consents,
  });
}

export function loadLobby(): Promise<LobbyRoom[]> {
  return call<LobbyRoom[]>("lobby_rooms");
}

export function joinRoom(
  slug: string,
  listeningBadge = false,
): Promise<{ visit_id: string; slug: string }> {
  return call("join_room", { p_slug: slug, p_listening_badge: listeningBadge });
}

export function heartbeat(visitId: string): Promise<void> {
  return call("heartbeat_visit", { p_visit: visitId });
}

export function leaveRoom(visitId: string): Promise<void> {
  return call("leave_room", { p_visit: visitId });
}

export function sendMessage(visitId: string, body: string): Promise<SendResult> {
  return call("send_room_message", { p_visit: visitId, p_body: body });
}

export function blockUser(userId: string): Promise<void> {
  return call("block_user", { p_blocked: userId });
}

export function reportUser(input: {
  reportedId: string;
  category: ReportCategory;
  details: string;
  messageId: string | null;
  roomId: string | null;
}): Promise<string> {
  return call("report_user", {
    p_reported: input.reportedId,
    p_category: input.category,
    p_details: input.details,
    p_message: input.messageId,
    p_room: input.roomId,
  });
}

export function loadPresence(roomId: string): Promise<Presence[]> {
  return call("list_room_presence", { p_room: roomId });
}

export function loadMessages(roomId: string): Promise<RoomMessage[]> {
  return call("list_room_messages", { p_room: roomId });
}

export function loadMyReports(): Promise<MyReport[]> {
  return call("list_my_reports");
}

export function loadStaffQueue(): Promise<StaffQueue> {
  return call("staff_list_queue");
}

export function markReport(id: string, status: MyReport["status"]): Promise<void> {
  return call("staff_mark_report", { p_report: id, p_status: status });
}

export function loadAckCandidates(visitId: string): Promise<{ user_id: string }[]> {
  return call("list_ack_candidates", { p_visit: visitId });
}

export function acknowledge(
  visitId: string,
  receiverId: string,
  kind: AckKind,
  note: string,
): Promise<AckResult> {
  return call("acknowledge", {
    p_visit: visitId,
    p_receiver: receiverId,
    p_kind: kind,
    p_note: note,
  });
}

export function loadProgress(): Promise<ProgressSnapshot> {
  return call("my_progress");
}

export function noteCafeOpened(): Promise<void> {
  return call("note_cafe_opened");
}

export function freezePoints(userId: string, note: string): Promise<void> {
  return call("staff_freeze_points", { p_user: userId, p_note: note });
}

export function restoreEarning(userId: string, note: string): Promise<void> {
  return call("staff_restore_earning", { p_user: userId, p_note: note });
}

export function reverseAcknowledgement(id: string, reason: string): Promise<void> {
  return call("staff_reverse_acknowledgement", { p_ack: id, p_reason: reason });
}

export function readBalances(
  userId: string,
): Promise<{ cp: number; rp: number; status: string }> {
  return call("staff_read_balances", { p_user: userId });
}

export function startBarista(): Promise<{
  session_id: string;
  messages: BaristaMessage[];
  preference: InteractionPreference | null;
  suggest_slug: string | null;
}> {
  return call("start_barista_session");
}

export async function sendBaristaTurn(
  sessionId: string,
  body: string,
  chip: InteractionPreference | null,
): Promise<BaristaTurn> {
  if (supabase) {
    const invoked = await supabase.functions.invoke("barista-turn", {
      body: { session_id: sessionId, body, chip },
      timeout: 8000,
    });
    if (!invoked.error && invoked.data && typeof invoked.data.say === "string") {
      return invoked.data as BaristaTurn;
    }
    // The function commits the host line only on a 200 response. A 404 (not
    // served) or a failed request has not stored this turn, so the script runs.
  }
  return call("barista_scripted_turn", {
    p_session: sessionId,
    p_body: body,
    p_chip: chip,
  });
}

export function exportMyData(): Promise<Record<string, unknown>> {
  return call("export_my_data");
}

export function listMyBlocks(): Promise<
  Array<{ blocked_id: string; pseudonym: string; created_at: string }>
> {
  return call("list_my_blocks");
}

export function unblockUser(userId: string): Promise<void> {
  return call("unblock_user", { p_blocked: userId });
}

export function deleteMyAccount(): Promise<void> {
  return call("delete_my_account");
}

export function keepPreference(
  sessionId: string,
  preference: InteractionPreference,
  keep: boolean,
): Promise<{ kept: boolean; suggest_slug: string | null }> {
  return call("set_barista_preference", {
    p_session: sessionId,
    p_preference: preference,
    p_keep: keep,
  });
}
