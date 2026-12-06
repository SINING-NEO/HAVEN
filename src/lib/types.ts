export type AgeBand = "y15_17" | "y18_25";

export type AccountStatus =
  | "active"
  | "points_frozen"
  | "cohort_review"
  | "suspended"
  | "banned"
  | "age_ineligible";

export type Profile = {
  id: string;
  pseudonym: string;
  avatar_key: string;
  age_band: AgeBand;
  status: AccountStatus;
  cafe_opened_at?: string | null;
};

export type LobbyRoom = {
  slug: string;
  name: string;
  purpose: string;
  capacity: number;
  is_open: boolean;
  seats_taken: number;
  cohort_closed: boolean;
  next_opens: string | null;
};

export type RoomMessage = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  pseudonym: string;
  avatar_key: string;
};

export type Presence = {
  visit_id: string;
  user_id: string;
  pseudonym: string;
  avatar_key: string;
  listening_badge: boolean;
  last_heartbeat_at: string;
};

export type SendResult = {
  message_id: string | null;
  crisis_signpost: boolean;
  age_ineligible: boolean;
  cohort_review: boolean;
  withheld: boolean;
  contact_withheld?: boolean;
};

export type ReportCategory =
  | "harassment"
  | "sexual"
  | "hate"
  | "spam"
  | "doxxing"
  | "age_eligibility"
  | "safety_concern_for_other"
  | "other";

export type MyReport = {
  id: string;
  category: ReportCategory;
  status: "received" | "in_review" | "action_taken" | "no_action";
  created_at: string;
};

export type StaffQueue = {
  reports: Array<{
    id: string;
    category: ReportCategory;
    status: MyReport["status"];
    details: string | null;
    created_at: string;
    reported_user_id: string | null;
    reporter_pseudonym: string | null;
    reported_pseudonym: string | null;
    message_body: string | null;
  }>;
  safety: Array<{
    id: string;
    source: string;
    severity: string;
    action_taken: string;
    excerpt: string | null;
    created_at: string;
    pseudonym: string;
  }>;
  acknowledgements: Array<{
    id: string;
    kind: AckKind;
    points_applied: boolean;
    created_at: string;
    giver_pseudonym: string;
    receiver_pseudonym: string;
    reversed: boolean;
  }>;
};

export type InteractionPreference = "casual" | "listen" | "share" | "support" | "unspecified";

export type BaristaMessage = {
  id: string;
  role: "member" | "host";
  body: string;
  created_at: string;
};

export type BaristaTurn = {
  say: string;
  suggest_slug: string | null;
  crisis_signpost: boolean;
  age_ineligible: boolean;
  cohort_review: boolean;
  ask_to_keep: boolean;
  end: boolean;
  provider_called: boolean;
  fallback_used: boolean;
  session_id: string;
};

export type AckKind = "heard" | "kindness" | "presence";

export type AckResult = {
  acknowledgement_id: string | null;
  already_sent: boolean;
  points_applied: boolean;
  cap_reached: boolean;
  crisis_signpost: boolean;
  age_ineligible: boolean;
  cohort_review: boolean;
  withheld: boolean;
  contact_withheld?: boolean;
};

export type ProgressSnapshot = {
  cp: number;
  rp: number;
  dampened: boolean;
  achievements: Array<{
    key: string;
    title: string;
    body: string;
    unlocked_at: string;
  }>;
  ledger: Array<{
    id: string;
    currency: "cp" | "rp";
    amount: number;
    reason: string;
    created_at: string;
    other_pseudonym: string | null;
    kind: AckKind | null;
  }>;
};

export const AVATARS = [
  "harbor",
  "kettle",
  "moss",
  "lantern",
  "paper",
  "pebble",
  "fern",
  "cup",
] as const;

export type AvatarKey = (typeof AVATARS)[number];

export const CONSENT_VERSION = "2026-12-06";

export const CONSENT_KEYS = [
  "terms",
  "privacy",
  "community_norms",
  "safety_review",
] as const;

export function ageLabel(band: AgeBand): string {
  return band === "y15_17" ? "15–17" : "18–25";
}

export function errorCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const known = [
    "not_configured",
    "not_authenticated",
    "not_onboarded",
    "already_onboarded",
    "age_band_required",
    "pseudonym_invalid",
    "pseudonym_taken",
    "consent_missing",
    "cohort_closed",
    "outside_window",
    "room_closed",
    "full",
    "not_active",
    "rate_limited",
    "visit_missing",
    "message_invalid",
    "invalid_block",
    "invalid_report",
    "report_invalid",
    "message_not_visible",
    "not_found",
    "not_staff",
    "too_soon",
    "need_messages",
    "points_frozen",
    "daily_send_cap",
    "cohort",
    "blocked",
    "self",
    "receiver_not_here",
    "receiver_unavailable",
    "note_too_long",
    "ack_invalid",
    "invalid_sanction",
    "session_missing",
    "session_idle",
    "keyword_locked",
  ];
  return known.find((code) => message.includes(code)) ?? "unknown";
}
