// Recruitment pipeline (HR requirements, section 2): where each candidate is, worked out
// from the CV status, the HR screening and the interview rounds.
import { liveRounds, roundTypeOf, ROUND_TYPES } from "./interviews";

export const PIPELINE_STAGES = [
  { key: "cv_received", label: "CV received" },
  { key: "cv_review", label: "CV review" },
  { key: "hr_screening", label: "HR telephonic screening" },
  { key: "tech_1", label: "Technical round 1" },
  { key: "tech_2", label: "Technical round 2 (offline)" },
  { key: "management", label: "Management round" },
  { key: "selected", label: "Selected" },
  { key: "offer", label: "Offer" }, // offer released, waiting for the candidate
  { key: "joining", label: "Joining" }, // offer accepted (joining pending or joined)
];

export const PIPELINE_STATES = [
  { key: "on_hold", label: "On hold" },
  { key: "rejected", label: "Rejected" },
  { key: "withdrawn", label: "Withdrawn" },
];

const REVIEW_STATUSES = ["under_review", "reviewed", "further_evaluation", "next_step", "marked_for_rejection"];

export function stageLabel(key) {
  return (
    PIPELINE_STAGES.find((s) => s.key === key)?.label ||
    PIPELINE_STATES.find((s) => s.key === key)?.label ||
    key
  );
}

/**
 * { stage, state } for one application (offer: its JobOffer, if any).
 * stage: one of PIPELINE_STAGES; state: active | on_hold | rejected | withdrawn
 */
export function pipelineOf(application, rounds = [], screening = null, offer = null) {
  const status = application?.status;
  const live = liveRounds(rounds);
  const last = live[live.length - 1] || null;

  let state = "active";
  if (["rejected", "archived", "duplication"].includes(status)) state = "rejected";
  else if (status === "withdrawn") state = "withdrawn";
  else if (status === "on_hold" || last?.status === "on_hold" || (!last && screening?.decision === "on_hold")) {
    state = "on_hold";
  }

  let stage;
  if (offer && ["released", "declined", "withdrawn"].includes(offer.status)) stage = "offer";
  else if (offer?.status === "accepted") stage = "joining";
  else if (status === "selected") stage = "selected";
  else if (last) {
    const type = roundTypeOf(last);
    if (last.status === "passed") {
      const order = ROUND_TYPES.map((t) => t.value);
      stage = order[order.indexOf(type) + 1] || "selected";
    } else {
      stage = type;
    }
  } else if (screening) {
    stage = screening.decision === "shortlisted" ? "tech_1" : "hr_screening";
  } else if (status === "shortlisted") stage = "hr_screening";
  else if (status === "new") stage = "cv_received";
  else if (REVIEW_STATUSES.includes(status) || status === "on_hold") stage = "cv_review";
  else stage = "cv_review";

  return { stage, state };
}
