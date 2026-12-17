// HR telephonic screening (HR requirements, section 4): shared options and helpers.

export const CALL_STATUSES = [
  { value: "connected", label: "Connected" },
  { value: "not_reachable", label: "Not reachable" },
  { value: "busy", label: "Busy / no answer" },
  { value: "call_back", label: "Asked to call back" },
  { value: "wrong_number", label: "Wrong number" },
  { value: "not_interested", label: "Not interested" },
];

export const CTC_TYPES = [
  { value: "monthly_salary", label: "Monthly salary" },
  { value: "stipend", label: "Stipend" },
  { value: "annual_ctc", label: "Annual CTC" },
];

export const SCREENING_DECISIONS = [
  { value: "pending", label: "Pending", color: "#4B5563", bg: "#F3F4F6" },
  { value: "shortlisted", label: "Shortlisted", color: "#047857", bg: "#D1FAE5" },
  { value: "on_hold", label: "On hold", color: "#B45309", bg: "#FEF3C7" },
  { value: "rejected", label: "Rejected", color: "#B91C1C", bg: "#FEE2E2" },
];

export function optionLabel(list, value) {
  return list.find((o) => o.value === value)?.label || "";
}

export function decisionMeta(value) {
  return SCREENING_DECISIONS.find((d) => d.value === value) || SCREENING_DECISIONS[0];
}

export function serializeScreening(s) {
  if (!s) return null;
  return {
    id: s.id,
    dateCalled: s.dateCalled,
    callStatus: s.callStatus || "",
    screeningDate: s.screeningDate,
    currentCtc: s.currentCtc || "",
    currentCtcType: s.currentCtcType || "",
    expectedCtc: s.expectedCtc || "",
    noticePeriod: s.noticePeriod || "",
    remarks: s.remarks || "",
    nextFollowUpDate: s.nextFollowUpDate,
    decision: s.decision || "pending",
    decisionReasonCode: s.decisionReasonCode || "",
    assignedHr: s.assignedHr || "",
    updatedBy: s.updatedBy || "",
    updatedAt: s.updatedAt,
  };
}
