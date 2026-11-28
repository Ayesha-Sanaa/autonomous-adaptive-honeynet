export type Counted = { value: string; count: number };

export type DayPoint = { day: string; count: number };
export type DayDecoyPoint = { day: string; decoy: string; count: number };

export type EventRow = {
  _id: string;
  id?: string;
  decoy: string;
  protocol: string;
  event_type: string;
  src_ip?: string;
  timestamp: string;
  username?: string;
  password?: string;
  command?: string;
  success?: boolean;
  session?: string;
  lateral_attempt?: boolean;
  lateral_target?: string;
  honeytoken?: { id: string; planted_in: string; kind: string; matched_field: string } | null;
  attack: { id: string; name: string; tactics: string[] }[];
};

export type Stats = {
  total: number;
  by_decoy: Counted[];
  by_event_type: Counted[];
  top_src_ip: Counted[];
  top_usernames: Counted[];
  top_passwords: Counted[];
  top_commands: Counted[];
  by_day: DayPoint[];
  by_day_decoy?: DayDecoyPoint[];
};

export type Attacker = {
  src_ip: string;
  events: number;
  first_seen: string;
  last_seen: string;
  decoys: string[];
  behaviours: { id: string; name: string; tactics: string[] }[];
  techniques: { id: string; name: string; tactics: string[]; events: number }[];
};

export type SessionActor = {
  actor_type: "likely_bot" | "likely_human" | "unknown" | string;
  confidence: number;
  reasons: string[];
  skill_level: "low" | "medium" | "high" | string;
};

export type DecisionRow = {
  _id: string;
  timestamp: string;
  phase?: "live" | "final";
  seq?: number | null;
  latency_ms?: number | null;
  arm?: string;
  action: string;
  raw_action?: string;
  fallback?: boolean;
  skill_mask_applied?: boolean;
  top_reasons?: string[];
  applied_action?: { type?: string; verified?: boolean; applied_at?: string; planted_path?: string };
};

export type LateralRow = {
  _id: string;
  session: string | null;
  src_ip: string | null;
  source_host: string;
  target_host: string;
  protocol: string;
  command: string;
  timestamp: string;
};

export type CampaignRow = {
  _id: string;
  id: string;
  reason: string;
  reasons: string[];
  sessions: string[];
  session_count: number;
  src_ips: string[];
  decoys: string[];
  techniques: { id: string; name: string }[];
  first_seen: string;
  last_seen: string;
};

export type Session = {
  session: string;
  decoy: string;
  src_ip: string;
  start: string;
  end: string;
  duration_s?: number;
  events?: number;
  login_success: boolean;
  logins: { username: string; password?: string; success: boolean; time?: string }[];
  commands: (string | { command: string; time?: string })[];
  techniques?: { id: string; name: string; tactics: string[]; events?: number }[];
  actor?: SessionActor;
  arm?: string | null;
  decisions?: DecisionRow[];
  lateral?: LateralRow[];
  events_detail?: EventRow[];
};

export type HoneytokenEntry = {
  id: string;
  kind: string;
  username?: string;
  planted_in: string;
  usable_on: string[];
  hit_count: number;
  hit: boolean;
  last_hit?: { src_ip?: string; decoy?: string; timestamp?: string; matched_field?: string; session?: string } | null;
};

export type HoneytokensResponse = {
  tokens: HoneytokenEntry[];
  recent_hits: {
    _id?: string;
    token_id: string;
    planted_in: string;
    src_ip?: string;
    decoy: string;
    session?: string;
    timestamp: string;
    matched_field: string;
  }[];
};

export type OpsSummary = {
  decision_latency_ms: { count: number; median: number | null; p95: number | null };
  fallback_rate: number;
  total_decisions: number;
  fallback_count: number;
  collector_sources: { decoy: string; offset: number; last_poll_at: string; last_event_at: string | null; lag_s: number | null }[];
  sidecar: { status?: string; model_loaded?: boolean; fallback_mode?: boolean };
  crdt: { nodes_total: number; nodes_up: number; ips_total: number };
  last_backup_at: string | null;
  last_backup_age_s: number | null;
};

export type Role = "admin" | "analyst";

export type User = {
  username: string;
  name?: string;
  email?: string | null;
  role: Role;
  status?: "active" | "invited" | "disabled";
  disabled?: boolean;
  must_change_password?: boolean;
  created_at?: string;
  last_login?: string | null;
  invite_expires_at?: string | null;
};

export type AuditRow = { time: string; actor: string; action: string; target: string; detail: string | null };