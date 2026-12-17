// Offer & joining (HR requirements, section 4): shared options and helpers.

export const OFFER_STATUSES = [
  { value: "draft", label: "Waiting for approval", color: "#B45309", bg: "#FEF3C7" },
  { value: "approved", label: "Approved", color: "#1D5758", bg: "#E6F7F6" },
  { value: "released", label: "Offer released", color: "#1A9E96", bg: "#E6FAF8" },
  { value: "accepted", label: "Accepted", color: "#047857", bg: "#D1FAE5" },
  { value: "declined", label: "Declined", color: "#B91C1C", bg: "#FEE2E2" },
  { value: "withdrawn", label: "Withdrawn", color: "#4B5563", bg: "#F3F4F6" },
];

// Candidate's answer to a released offer
export const OFFER_RESPONSES = [
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
  { value: "withdrawn", label: "Withdrawn" },
];

export const JOINING_STATUSES = [
  { value: "pending", label: "Pending", color: "#B45309", bg: "#FEF3C7" },
  { value: "joined", label: "Joined", color: "#047857", bg: "#D1FAE5" },
  { value: "dropped_out", label: "Dropped out", color: "#B91C1C", bg: "#FEE2E2" },
];

export function offerStatusMeta(value) {
  return OFFER_STATUSES.find((s) => s.value === value) || null;
}

export function joiningStatusMeta(value) {
  return JOINING_STATUSES.find((s) => s.value === value) || JOINING_STATUSES[0];
}

export function serializeOffer(o) {
  if (!o) return null;
  return {
    id: o.id,
    status: o.status,
    offeredCtc: o.offeredCtc || "",
    ctcType: o.ctcType || "",
    remarks: o.remarks || "",
    preparedBy: o.preparedBy || "",
    approvedBy: o.approvedBy || "",
    approvedAt: o.approvedAt,
    releaseDate: o.releaseDate,
    releasedBy: o.releasedBy || "",
    responseDate: o.responseDate,
    responseRemarks: o.responseRemarks || "",
    expectedJoiningDate: o.expectedJoiningDate,
    actualJoiningDate: o.actualJoiningDate,
    joiningStatus: o.joiningStatus || "pending",
    joiningRemarks: o.joiningRemarks || "",
    updatedAt: o.updatedAt,
  };
}
