// The full story of one application, from submission to today (server side).
// Built from the history log, plus the dates kept on the interview rounds, assessments,
// notes, HR screening and offer, so records from before the log existed are covered too.
import { prisma } from "./prisma";
import { reasonCodeLabel, statusLabel } from "./applicationStatus";
import {
  CANCEL_REASONS,
  RESCHEDULE_REASONS,
  averageScore,
  formatIST,
  levelLabel,
  modeLabel,
  reasonText,
  recommendationMeta,
  roundStatusMeta,
  roundTypeOf,
} from "./interviews";
import { CALL_STATUSES, CTC_TYPES, SCREENING_DECISIONS, optionLabel } from "./hrScreening";
import { JOINING_STATUSES, OFFER_STATUSES } from "./offers";

const NEAR_MS = 5 * 60 * 1000; // a logged event within 5 minutes describes the same change
const time = (d) => (d ? new Date(d).getTime() : null);
const iso = (d) => (d ? new Date(d).toISOString() : null);

function decisionText(value, isManagement) {
  if (value === "passed" && isManagement) return "Selected";
  return roundStatusMeta(value).label;
}

/** One logged event -> a timeline item */
function fromEvent(e) {
  const base = { key: `e-${e.id}`, at: iso(e.createdAt), by: e.userName || "System", lines: [] };
  const level = e.detail || "Interview";
  const isManagement = e.detail === "Management Round";
  const remarks = e.remarks ? [e.remarks] : [];
  switch (e.type) {
    case "received":
      return { ...base, kind: "received", title: "Application submitted", lines: e.detail ? [e.detail] : [] };
    case "status":
      return {
        ...base,
        kind: "status",
        title: `CV status: ${statusLabel(e.fromValue) || "—"} → ${statusLabel(e.toValue)}`,
        lines: [...(e.reasonCode ? [`Reason: ${reasonCodeLabel(e.reasonCode) || e.reasonCode}`] : []), ...remarks],
      };
    case "screening":
      return {
        ...base,
        kind: "screening",
        title: `HR telephonic screening: ${optionLabel(SCREENING_DECISIONS, e.fromValue) || "Pending"} → ${optionLabel(SCREENING_DECISIONS, e.toValue)}`,
        lines: [...(e.reasonCode ? [`Reason: ${reasonCodeLabel(e.reasonCode) || e.reasonCode}`] : []), ...remarks],
      };
    case "interview_scheduled":
      return {
        ...base,
        kind: "interview",
        title: `${level} scheduled`,
        lines: [e.toValue ? `For ${formatIST(e.toValue)}` : "Date and time to be confirmed"],
      };
    case "interview_rescheduled":
      return {
        ...base,
        kind: "reschedule",
        title: `${level} rescheduled`,
        lines: [
          `From ${e.fromValue ? formatIST(e.fromValue) : "no date"} to ${e.toValue ? formatIST(e.toValue) : "no date"}`,
          ...(e.reasonCode ? [`Reason: ${reasonText(RESCHEDULE_REASONS, e.reasonCode)}`] : []),
          ...remarks,
        ],
      };
    case "interview_completed":
      return { ...base, kind: "completed", title: `${level} completed`, lines: ["Decision pending"] };
    case "interview_result":
      return {
        ...base,
        kind: "decision",
        tone: e.toValue,
        title: `${level}: ${decisionText(e.toValue, isManagement)}`,
        lines: [
          ...(e.fromValue && e.fromValue !== "scheduled"
            ? [`Changed from ${decisionText(e.fromValue, isManagement)}`]
            : []),
          ...remarks,
        ],
      };
    case "interview_cancelled":
      return {
        ...base,
        kind: "cancel",
        title: `${level} cancelled`,
        lines: [...(e.reasonCode ? [`Reason: ${reasonText(CANCEL_REASONS, e.reasonCode)}`] : []), ...remarks],
      };
    case "interview_deleted":
      return { ...base, kind: "cancel", title: `${level} deleted`, lines: remarks };
    case "hired":
      return { ...base, kind: "decision", tone: "passed", title: "Marked as Selected", lines: remarks };
    case "offer":
      return {
        ...base,
        kind: "offer",
        title: e.fromValue
          ? `Offer: ${optionLabel(OFFER_STATUSES, e.fromValue)} → ${optionLabel(OFFER_STATUSES, e.toValue)}`
          : "Offer prepared, waiting for approval",
        lines: remarks,
      };
    case "joining":
      return {
        ...base,
        kind: "offer",
        title: `Joining: ${optionLabel(JOINING_STATUSES, e.fromValue) || "Pending"} → ${optionLabel(JOINING_STATUSES, e.toValue)}`,
        lines: remarks,
      };
    default:
      return { ...base, kind: "status", title: e.type, lines: remarks };
  }
}

/**
 * Everything about one application, for its detail page.
 * Returns null if the application doesn't exist.
 */
export async function applicationDetail(id) {
  const application = await prisma.jobApplication.findUnique({ where: { id } });
  if (!application) return null;

  const safe = (model, query, fallback = []) => (model ? query(model) : Promise.resolve(fallback));
  const [events, rounds, reschedules, feedback, notes, screening, offer] = await Promise.all([
    safe(prisma.applicationEvent, (m) => m.findMany({ where: { applicationId: id }, orderBy: { createdAt: "asc" } })),
    safe(prisma.interviewRound, (m) => m.findMany({ where: { applicationId: id }, orderBy: { level: "asc" } })),
    safe(prisma.interviewReschedule, (m) => m.findMany({ where: { applicationId: id }, orderBy: { createdAt: "asc" } })),
    safe(prisma.interviewFeedback, (m) => m.findMany({ where: { applicationId: id }, orderBy: { submittedAt: "asc" } })),
    safe(prisma.interviewNote, (m) => m.findMany({ where: { applicationId: id }, orderBy: { createdAt: "asc" } })),
    safe(prisma.hrScreening, (m) => m.findUnique({ where: { applicationId: id } }), null),
    safe(prisma.jobOffer, (m) => m.findUnique({ where: { applicationId: id } }), null),
  ]);

  const roundById = new Map(rounds.map((r) => [r.id, r]));
  const roundName = (roundId) => (roundById.has(roundId) ? levelLabel(roundById.get(roundId)) : "Interview");

  // was this change already written to the history log?
  const logged = (type, at, match = () => true) =>
    events.some((e) => e.type === type && match(e) && (at === null || Math.abs(time(e.createdAt) - time(at)) <= NEAR_MS));

  const items = events.map(fromEvent);
  const add = (item) => item.at && items.push({ by: "System", lines: [], ...item });

  // Submission
  if (!events.some((e) => e.type === "received")) {
    add({
      key: "submitted",
      at: iso(application.createdAt),
      kind: "received",
      title: "Application submitted",
      by: `${application.fullName} (careers page)`,
      lines: application.referralSource ? [`Source: ${application.referralSource}`] : [],
    });
  }

  // Latest CV status note, if it was set before the log existed
  if (application.statusReasonAt && !logged("status", application.statusReasonAt)) {
    add({
      key: "status-note",
      at: iso(application.statusReasonAt),
      kind: "status",
      title: `CV status: ${statusLabel(application.status)}`,
      by: application.statusReasonBy || "System",
      lines: [
        ...(application.statusReasonCode ? [`Reason: ${reasonCodeLabel(application.statusReasonCode)}`] : []),
        ...(application.statusReason ? [application.statusReason] : []),
      ],
    });
  }

  // HR telephonic screening
  if (screening) {
    const screeningLogged = events.some((e) => e.type === "screening");
    if (!screeningLogged) {
      add({
        key: "screening",
        at: iso(screening.createdAt),
        kind: "screening",
        title: `HR telephonic screening: ${optionLabel(SCREENING_DECISIONS, screening.decision) || "Pending"}`,
        by: screening.updatedBy || "System",
        lines: screening.remarks ? [screening.remarks] : [],
      });
    }
    if (screening.dateCalled) {
      add({
        key: "screening-call",
        at: iso(screening.dateCalled),
        kind: "screening",
        title: "HR call",
        by: screening.assignedHr || screening.updatedBy || "HR",
        lines: [
          ...(screening.callStatus ? [`Call status: ${optionLabel(CALL_STATUSES, screening.callStatus)}`] : []),
          ...(screening.currentCtc
            ? [`Current CTC: ${screening.currentCtc}${screening.currentCtcType ? ` (${optionLabel(CTC_TYPES, screening.currentCtcType)})` : ""}`]
            : []),
          ...(screening.expectedCtc ? [`Expected CTC: ${screening.expectedCtc}`] : []),
          ...(screening.noticePeriod ? [`Notice period: ${screening.noticePeriod}`] : []),
          ...(screening.nextFollowUpDate
            ? [`Next follow-up: ${new Date(screening.nextFollowUpDate).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`]
            : []),
        ],
        dateOnly: true,
      });
    }
  }

  // Interview rounds
  rounds.forEach((r) => {
    const name = levelLabel(r);
    const isManagement = roundTypeOf(r) === "management";
    const sameRound = (e) => !e.roundId || e.roundId === r.id;
    if (!logged("interview_scheduled", r.createdAt, sameRound)) {
      add({
        key: `round-${r.id}`,
        at: iso(r.createdAt),
        kind: "interview",
        title: `${name} scheduled`,
        lines: [
          r.scheduledAt ? `For ${formatIST(r.scheduledAt)}` : "Date and time to be confirmed",
          ...(r.interviewerNames?.length ? [`Panel: ${r.interviewerNames.join(", ")}`] : []),
          ...(r.mode ? [`Mode: ${modeLabel(r.mode)}`] : []),
        ],
      });
    }
    if (r.completedAt && !logged("interview_completed", r.completedAt, sameRound) && !(r.decidedAt && Math.abs(time(r.decidedAt) - time(r.completedAt)) <= NEAR_MS)) {
      add({ key: `done-${r.id}`, at: iso(r.completedAt), kind: "completed", title: `${name} completed`, lines: ["Decision pending"] });
    }
    if (r.decidedAt && ["passed", "rejected", "on_hold"].includes(r.status) && !logged("interview_result", r.decidedAt, sameRound)) {
      add({
        key: `decision-${r.id}`,
        at: iso(r.decidedAt),
        kind: "decision",
        tone: r.status,
        title: `${name}: ${decisionText(r.status, isManagement)}`,
        lines: r.feedback ? [r.feedback] : [],
      });
    }
    if (r.cancelledAt && !logged("interview_cancelled", r.cancelledAt, sameRound)) {
      add({
        key: `cancel-${r.id}`,
        at: iso(r.cancelledAt),
        kind: "cancel",
        title: `${name} cancelled`,
        by: r.cancelledBy || "System",
        lines: [
          ...(r.cancelReason ? [`Reason: ${reasonText(CANCEL_REASONS, r.cancelReason)}`] : []),
          ...(r.cancelRemarks ? [r.cancelRemarks] : []),
        ],
      });
    }
  });

  reschedules.forEach((x) => {
    if (logged("interview_rescheduled", x.createdAt, (e) => !e.roundId || e.roundId === x.roundId)) return;
    add({
      key: `resched-${x.id}`,
      at: iso(x.createdAt),
      kind: "reschedule",
      title: `${roundName(x.roundId)} rescheduled`,
      by: x.changedBy || "System",
      lines: [
        `From ${x.fromAt ? formatIST(x.fromAt) : "no date"} to ${x.toAt ? formatIST(x.toAt) : "no date"}`,
        `Reason: ${reasonText(RESCHEDULE_REASONS, x.reason)}`,
        ...(x.remarks ? [x.remarks] : []),
      ],
    });
  });

  // Panel assessments and the team's interview notes (not in the history log)
  feedback.forEach((f) => {
    const rec = recommendationMeta(f.recommendation);
    const avg = averageScore(f.scores || []);
    const lines = [
      ...(rec ? [`Recommendation: ${rec.label}`] : []),
      ...(avg !== null ? [`Average rating: ${avg} / 5`] : f.rating ? [`Rating: ${f.rating} / 5`] : []),
      ...(f.notes ? [f.notes] : []),
    ];
    add({
      key: `fb-${f.id}`,
      at: iso(f.submittedAt),
      kind: "assessment",
      title: `Assessment submitted for ${roundName(f.roundId)}`,
      by: f.interviewerName,
      lines,
    });
    if (f.updatedAt && time(f.updatedAt) - time(f.submittedAt) > NEAR_MS) {
      add({
        key: `fb-upd-${f.id}`,
        at: iso(f.updatedAt),
        kind: "assessment",
        title: `Assessment updated for ${roundName(f.roundId)}`,
        by: f.interviewerName,
        lines: rec ? [`Recommendation: ${rec.label}`] : [],
      });
    }
  });
  notes.forEach((n) => {
    add({
      key: `note-${n.id}`,
      at: iso(n.createdAt),
      kind: "note",
      title: `Note added for ${roundName(n.roundId)}`,
      by: n.authorName,
      lines: [n.text],
    });
  });

  // Offer & joining, if recorded before the log existed
  if (offer) {
    const offerLogged = (to, at) => logged("offer", at, (e) => (to ? e.toValue === to : !e.fromValue));
    if (!offerLogged(null, offer.createdAt)) {
      add({
        key: "offer-prep",
        at: iso(offer.createdAt),
        kind: "offer",
        title: "Offer prepared",
        by: offer.preparedBy || "System",
        lines: offer.offeredCtc ? [`Offered CTC: ${offer.offeredCtc}`] : [],
      });
    }
    if (offer.approvedAt && !offerLogged("approved", offer.approvedAt)) {
      add({ key: "offer-appr", at: iso(offer.approvedAt), kind: "offer", title: "Offer approved", by: offer.approvedBy || "System" });
    }
    if (offer.releaseDate && !events.some((e) => e.type === "offer" && e.toValue === "released")) {
      add({ key: "offer-rel", at: iso(offer.releaseDate), kind: "offer", title: "Offer released", by: offer.releasedBy || "System", dateOnly: true });
    }
    if (offer.responseDate && ["accepted", "declined", "withdrawn"].includes(offer.status) && !events.some((e) => e.type === "offer" && e.toValue === offer.status)) {
      add({
        key: "offer-resp",
        at: iso(offer.responseDate),
        kind: "offer",
        title: `Offer ${offer.status}`,
        lines: offer.responseRemarks ? [offer.responseRemarks] : [],
        dateOnly: true,
      });
    }
    if (offer.actualJoiningDate && !events.some((e) => e.type === "joining" && e.toValue === "joined")) {
      add({ key: "joined", at: iso(offer.actualJoiningDate), kind: "offer", title: "Joined", dateOnly: true });
    }
  }

  // Selected with the old "Hire" step
  if (application.hiredAt && !events.some((e) => (e.type === "status" && e.toValue === "selected") || e.type === "hired")) {
    add({ key: "hired", at: iso(application.hiredAt), kind: "decision", tone: "passed", title: "Marked as Selected", lines: application.hiringTerms ? [application.hiringTerms] : [] });
  }

  items.sort((a, b) => time(a.at) - time(b.at));

  return { application, rounds, screening, offer, feedback, timeline: items };
}
