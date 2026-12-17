// CV statuses (HR requirements, section 3) and the reasons each one needs.
// Shared by the admin pages and the APIs.

export const APPLICATION_STATUSES = [
  { value: "new", label: "New" },
  { value: "under_review", label: "Under review" },
  { value: "reviewed", label: "Reviewed" },
  { value: "further_evaluation", label: "Further evaluation required" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "on_hold", label: "On hold" },
  { value: "marked_for_rejection", label: "Marked for rejection" }, // staff; an admin confirms
  { value: "rejected", label: "Rejected" }, // admins only
  { value: "selected", label: "Selected" },
  { value: "withdrawn", label: "Withdrawn" }, // the candidate pulled out (also set from the offer)
];

export const STATUS_VALUES = APPLICATION_STATUSES.map((s) => s.value);

export function statusLabel(value) {
  if (value === "archived") return "Rejected";
  if (value === "next_step") return "Further evaluation required"; // older records
  if (value === "duplication") return "Rejected"; // older records (status removed)
  return APPLICATION_STATUSES.find((s) => s.value === value)?.label || value || "";
}

// A note is required for these
export const NOTE_STATUSES = ["reviewed", "further_evaluation", "on_hold", "withdrawn"];
// A reason from the list below + remarks are required for these
export const REASON_CODE_STATUSES = ["marked_for_rejection", "rejected"];
export const REASON_STATUSES = [...NOTE_STATUSES, ...REASON_CODE_STATUSES];
export const STATUS_REASON_LIMIT = 1000;

export const REJECTION_REASONS = [
  { value: "skills_mismatch", label: "Experience or skills mismatch" },
  { value: "requirements_not_met", label: "Job requirements not met" },
  { value: "insufficient_projects", label: "Insufficient project exposure" },
  { value: "salary_beyond_budget", label: "Salary beyond budget" },
  { value: "duplicate_application", label: "Duplicate application" },
  { value: "incomplete_cv", label: "Incomplete CV" },
  { value: "other", label: "Other" },
];
export const REJECTION_REASON_VALUES = REJECTION_REASONS.map((r) => r.value);

export function needsReason(status) {
  return REASON_STATUSES.includes(status);
}

export function needsReasonCode(status) {
  return REASON_CODE_STATUSES.includes(status);
}

export function reasonCodeLabel(code) {
  return REJECTION_REASONS.find((r) => r.value === code)?.label || "";
}

// Suggested reason when a status is first chosen
export function defaultReasonCode(status) {
  return "";
}

// Label and hint for the note / remarks box of each status
export function reasonLabel(status) {
  if (needsReasonCode(status)) return "Remarks";
  if (status === "further_evaluation") return "What should happen next?";
  return "Note";
}

export function reasonPlaceholder(status) {
  switch (status) {
    case "reviewed":
      return "What did you find in your review?";
    case "further_evaluation":
      return "e.g. Share the machine task / Schedule a direct technical interview / Call for an HR discussion";
    case "on_hold":
      return "Why is this application on hold?";
    case "withdrawn":
      return "Why did the candidate withdraw?";
    default:
      return "Explain the reason in a sentence or two";
  }
}
