// Interview process: shared constants and helpers (used by admin pages and APIs)

export const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

export const ROUND_STATUSES = [
  { value: "scheduled", label: "Scheduled", color: "#1D5758", bg: "#E6F7F6", border: "rgba(29, 87, 88, 0.25)" },
  { value: "passed", label: "Shortlisted", color: "#047857", bg: "#D1FAE5", border: "#6EE7B7" },
  { value: "on_hold", label: "On hold", color: "#B45309", bg: "#FEF3C7", border: "#FCD34D" },
  { value: "rejected", label: "Rejected", color: "#B91C1C", bg: "#FEE2E2", border: "#FCA5A5" },
  { value: "cancelled", label: "Cancelled", color: "#4B5563", bg: "#F3F4F6", border: "#D1D5DB" },
];

// Outcomes the admin team can record for a level
export const RESULT_OPTIONS = ["passed", "on_hold", "rejected"];

export const INTERVIEW_MODES = [
  { value: "online", label: "Online" },
  { value: "in_person", label: "In person" },
  { value: "phone", label: "Phone" },
  { value: "hybrid", label: "Hybrid" }, // online + in person: meeting link and location
];

export const LEVEL_TITLE_SUGGESTIONS = ["Technical", "Managerial", "HR", "Final"];

// Fixed interview rounds (HR requirements), after the HR telephonic screening.
export const ROUND_TYPES = [
  { value: "tech_1", label: "Technical Round 1", short: "T1" },
  { value: "tech_2", label: "Technical Round 2", short: "T2", offlineOnly: true },
  { value: "management", label: "Management Round", short: "MR" },
];

export function roundTypeMeta(value) {
  return ROUND_TYPES.find((t) => t.value === value) || null;
}

/** The round's type. Older levels have none, so they are read by their level number. */
export function roundTypeOf(round) {
  if (!round) return null;
  if (round.roundType) return round.roundType;
  if (round.level <= 1) return "tech_1";
  return round.level === 2 ? "tech_2" : "management";
}

/** Short marker, e.g. "T1" (older levels: "L1") */
export function roundShort(round) {
  if (!round) return "";
  return roundTypeMeta(round.roundType)?.short || `L${round.level}`;
}

/** Rounds that were not cancelled, in order */
export function liveRounds(rounds = []) {
  return [...rounds].filter((r) => r.status !== "cancelled").sort((a, b) => a.level - b.level);
}

/**
 * The round that can be scheduled next: "tech_1" | "tech_2" | "management",
 * null when the Management round is done, or false while the latest round has no
 * "Shortlisted" decision yet.
 */
export function nextRoundType(rounds = []) {
  const live = liveRounds(rounds);
  const last = live[live.length - 1];
  if (!last) return "tech_1";
  if (last.status !== "passed") return false;
  const order = ROUND_TYPES.map((t) => t.value);
  const index = order.indexOf(roundTypeOf(last));
  return index >= 0 && index < order.length - 1 ? order[index + 1] : null;
}

/** Decision of a round: "Shortlisted" / "Selected" (Management) / "Rejected" / "On hold" / null */
export function decisionLabel(round) {
  if (!round) return null;
  if (round.status === "passed") return roundTypeOf(round) === "management" ? "Selected" : "Shortlisted";
  if (round.status === "rejected") return "Rejected";
  if (round.status === "on_hold") return "On hold";
  return null;
}

// Interview status (separate from the decision)
export const INTERVIEW_STATUSES = {
  scheduled: { label: "Scheduled", color: "#1D5758", bg: "#E6F7F6" },
  rescheduled: { label: "Rescheduled", color: "#B45309", bg: "#FEF3C7" },
  completed: { label: "Completed", color: "#374151", bg: "#F3F4F6" },
  cancelled: { label: "Cancelled", color: "#B91C1C", bg: "#FEE2E2" },
};

export function interviewStatusOf(round) {
  let key = "scheduled";
  if (round?.status === "cancelled") key = "cancelled";
  else if (["passed", "rejected", "on_hold"].includes(round?.status) || round?.completedAt) key = "completed";
  else if ((round?.rescheduleCount || 0) > 0) key = "rescheduled";
  return { key, ...INTERVIEW_STATUSES[key] };
}

export const RESCHEDULE_REASONS = [
  { value: "candidate_request", label: "Candidate request" },
  { value: "interviewer_request", label: "Interviewer request" },
  { value: "panel_unavailable", label: "Panel unavailable" },
  { value: "scheduling_conflict", label: "Scheduling conflict" },
  { value: "technical_issue", label: "Technical issue" },
  { value: "other", label: "Other" },
];

export const CANCEL_REASONS = [
  { value: "candidate_withdrawal", label: "Candidate request / withdrawal" },
  { value: "panel_unavailable", label: "Interviewer or panel unavailable" },
  { value: "scheduling_conflict", label: "Scheduling conflict" },
  { value: "position_closed", label: "Position on hold / closed" },
  { value: "other", label: "Other" },
];

export function reasonText(list, value) {
  return list.find((r) => r.value === value)?.label || value || "";
}

export function roundStatusMeta(value) {
  return ROUND_STATUSES.find((s) => s.value === value) || ROUND_STATUSES[0];
}

export function modeLabel(value) {
  return INTERVIEW_MODES.find((m) => m.value === value)?.label || "";
}

export function levelLabel(round) {
  if (!round) return "";
  const type = roundTypeMeta(round.roundType);
  if (type) return type.label;
  return round.title ? `Level ${round.level} · ${round.title}` : `Level ${round.level}`;
}

/** Overall hiring stage of an application, from its status and its interview rounds. */
export function getStage(application, rounds = []) {
  const sorted = [...rounds].sort((a, b) => a.level - b.level);
  const live = sorted.filter((r) => r.status !== "cancelled");
  const latest = live[live.length - 1] || sorted[sorted.length - 1];
  const status = application?.status;

  if (status === "selected") {
    return { key: "hired", label: "Selected", color: "#047857", bg: "#D1FAE5" };
  }
  if (status === "withdrawn") {
    return { key: "rejected", label: "Withdrawn", color: "#4B5563", bg: "#F3F4F6" };
  }
  if (status === "rejected" || status === "archived") {
    return {
      key: "rejected",
      label: latest ? `Rejected at ${roundShort(latest)}` : "Rejected",
      color: "#B91C1C",
      bg: "#FEE2E2",
    };
  }
  if (!latest) {
    return { key: "not_scheduled", label: "Not scheduled", color: "#4B5563", bg: "#F3F4F6" };
  }
  const meta = roundStatusMeta(latest.status);
  if (latest.status === "passed") {
    return {
      key: "in_progress",
      label:
        roundTypeOf(latest) === "management"
          ? "Selected · hire pending"
          : `${roundShort(latest)} shortlisted · next round`,
      color: meta.color,
      bg: meta.bg,
    };
  }
  return {
    key: "in_progress",
    label: `${roundShort(latest)} · ${meta.label}`,
    color: meta.color,
    bg: meta.bg,
  };
}

/** ISO date -> value for <input type="datetime-local"> (in the viewer's time zone) */
export function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value -> ISO string (or null) */
export function fromLocalInput(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function formatDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Panel member feedback (from their private link)
export const FEEDBACK_RECOMMENDATIONS = [
  { value: "strong_yes", label: "Strong yes", color: "#047857", bg: "#D1FAE5" },
  { value: "yes", label: "Yes", color: "#0F766E", bg: "#E6F7F6" },
  { value: "no", label: "No", color: "#B45309", bg: "#FEF3C7" },
  { value: "strong_no", label: "Strong no", color: "#B91C1C", bg: "#FEE2E2" },
];

export function recommendationMeta(value) {
  return FEEDBACK_RECOMMENDATIONS.find((r) => r.value === value) || null;
}

/** Average of the role-based criteria ratings, e.g. 3.8 (or null) */
export function averageScore(scores = []) {
  const list = (scores || []).filter((s) => Number.isFinite(s?.rating));
  if (!list.length) return null;
  return Math.round((list.reduce((sum, s) => sum + s.rating, 0) / list.length) * 10) / 10;
}

// Levels whose feedback can still be changed by the panel
export const FEEDBACK_OPEN_STATUSES = ["scheduled", "on_hold"];

/** "Thu, 12 Nov 2026, 10:30 AM IST" */
export function formatIST(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleString("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })} IST`;
}
