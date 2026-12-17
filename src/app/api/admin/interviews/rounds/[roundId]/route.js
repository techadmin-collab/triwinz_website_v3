import { NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { requireModule } from "../../../../../../lib/requireAdmin";
import {
  CANCEL_REASONS,
  OBJECT_ID_RE,
  RESCHEDULE_REASONS,
  ROUND_STATUSES,
  levelLabel,
  liveRounds,
  roundTypeOf,
} from "../../../../../../lib/interviews";
import { isSuperAdminSession } from "../../../../../../lib/permissions";
import { logApplicationEvent } from "../../../../../../lib/applicationHistory";

const iso = (d) => (d ? new Date(d).toISOString() : null);
import { sendApplicationRejectedEmail } from "../../../../../../lib/sendApplicationEmails";
import { sendInterviewEmails } from "../../../../../../lib/interviewEmails";
import {
  clientOutdated,
  badRequest,
  resolveInterviewers,
  parseRoundDetails,
  roundsFor,
  str,
} from "../../_server";

const STATUS_VALUES = ROUND_STATUSES.map((s) => s.value);

// Edit a level's details and/or record its result
export async function PUT(req, { params }) {
  const { error, session } = await requireModule("interviews");
  if (error) return error;
  const outdated = clientOutdated();
  if (outdated) return outdated;

  const { roundId } = await params;
  if (!OBJECT_ID_RE.test(roundId)) return badRequest("Not found", 404);
  const round = await prisma.interviewRound.findUnique({ where: { id: roundId } });
  if (!round) return badRequest("Not found", 404);
  const application = await prisma.jobApplication.findUnique({ where: { id: round.applicationId } });
  if (!application) return badRequest("Application not found", 404);

  const body = await req.json();
  const details = parseRoundDetails(body);
  if (details.error) return badRequest(details.error);
  const data = { ...details.data };

  if ("interviewerIds" in body) {
    const people = await resolveInterviewers(body.interviewerIds);
    if (people.error) return badRequest(people.error);
    data.interviewerIds = people.ids;
    data.interviewerNames = people.names;
  }

  const userName = session?.user?.name || session?.user?.email || null;
  if (round.status === "cancelled") {
    return badRequest("This interview was cancelled, so it can't be changed. Schedule the round again instead.");
  }

  // Technical Round 2 is always offline
  if (round.roundType === "tech_2") {
    if ("mode" in data && data.mode !== "in_person") {
      return badRequest("Technical Round 2 is always offline (in person).");
    }
    if ("location" in data && !data.location) {
      return badRequest("Technical Round 2 is offline. Add the office location.");
    }
  }

  // Rescheduling an interview that already had a date needs a reason
  const rescheduling =
    "scheduledAt" in data && Boolean(round.scheduledAt) && iso(data.scheduledAt) !== iso(round.scheduledAt);
  if (rescheduling) {
    if (round.status !== "scheduled" || round.completedAt) {
      return badRequest("Only an upcoming interview can be rescheduled.");
    }
    if (!RESCHEDULE_REASONS.some((r) => r.value === body.rescheduleReason)) {
      return badRequest("Please choose a reason for rescheduling.");
    }
    if (body.rescheduleReason === "other" && !str(body.rescheduleRemarks)) {
      return badRequest("Please add remarks for the reschedule reason “Other”.");
    }
    data.rescheduleCount = (round.rescheduleCount || 0) + 1;
  }

  // The interview took place; the decision can follow later
  const markingCompleted = body.markCompleted === true && round.status === "scheduled" && !round.completedAt;
  if (markingCompleted) data.completedAt = new Date();

  const statusChanging = "status" in body && body.status !== round.status;
  if ("status" in body) {
    if (!STATUS_VALUES.includes(body.status)) return badRequest("Invalid result");
    if (statusChanging) {
      const live = liveRounds(await roundsFor(round.applicationId));
      const lastLive = live[live.length - 1];
      if (lastLive && lastLive.id !== round.id) {
        return badRequest("Only the latest round's decision can be changed.");
      }
      if (body.status === "cancelled") {
        if (round.status !== "scheduled") return badRequest("Only a scheduled interview can be cancelled.");
        if (!CANCEL_REASONS.some((r) => r.value === body.cancelReason)) {
          return badRequest("Please choose a reason for cancelling.");
        }
        if (body.cancelReason === "other" && !str(body.cancelRemarks)) {
          return badRequest("Please add remarks for the cancel reason “Other”.");
        }
        data.cancelReason = body.cancelReason;
        data.cancelRemarks = str(body.cancelRemarks);
        data.cancelledAt = new Date();
        data.cancelledBy = userName;
      }
      data.status = body.status;
      data.decidedAt = ["passed", "rejected", "on_hold"].includes(body.status) ? new Date() : null;
      if (["passed", "rejected", "on_hold"].includes(body.status) && !round.completedAt) {
        data.completedAt = new Date();
      }
    }
  }

  if ("feedback" in body) data.feedback = str(body.feedback);
  if ("rating" in body) {
    const r = Number(body.rating);
    data.rating = Number.isInteger(r) && r >= 1 && r <= 5 ? r : null;
  }

  // The Management decision can't change once an offer exists for the candidate
  if (statusChanging && roundTypeOf(round) === "management" && prisma.jobOffer) {
    const offer = await prisma.jobOffer.findUnique({ where: { applicationId: round.applicationId } });
    if (offer) return badRequest("An offer has already been prepared, so the Management Round decision can't be changed.");
  }

  const updated = await prisma.interviewRound.update({ where: { id: roundId }, data });

  // History: rescheduled / result recorded / cancelled
  if ("scheduledAt" in data && iso(data.scheduledAt) !== iso(round.scheduledAt)) {
    if (rescheduling && prisma.interviewReschedule) {
      await prisma.interviewReschedule
        .create({
          data: {
            roundId,
            applicationId: round.applicationId,
            fromAt: round.scheduledAt,
            toAt: data.scheduledAt,
            reason: body.rescheduleReason,
            remarks: str(body.rescheduleRemarks),
            changedBy: userName,
          },
        })
        .catch((err) => console.error("Could not save the reschedule:", err));
    }
    await logApplicationEvent({
      applicationId: round.applicationId,
      type: "interview_rescheduled",
      from: iso(round.scheduledAt),
      to: iso(data.scheduledAt),
      reasonCode: rescheduling ? body.rescheduleReason : null,
      remarks: rescheduling ? str(body.rescheduleRemarks) : null,
      detail: levelLabel(updated),
      roundId,
      session,
    });
  }
  if (markingCompleted) {
    await logApplicationEvent({
      applicationId: round.applicationId,
      type: "interview_completed",
      detail: levelLabel(updated),
      roundId,
      session,
    });
  }
  if (statusChanging) {
    const cancelled = body.status === "cancelled";
    await logApplicationEvent({
      applicationId: round.applicationId,
      type: cancelled ? "interview_cancelled" : "interview_result",
      from: round.status,
      to: body.status,
      reasonCode: cancelled ? body.cancelReason : null,
      remarks: cancelled
        ? str(body.cancelRemarks)
        : typeof body.feedback === "string"
          ? body.feedback.trim() || null
          : null,
      detail: levelLabel(updated),
      roundId,
      session,
    });
  }

  // Keep the application's main status in sync with the result
  let appStatus = application.status;
  if (statusChanging) {
    if (body.status === "rejected") {
      appStatus = "rejected";
    } else if (body.status === "passed" && roundTypeOf(round) === "management") {
      // Management Round "Selected" -> the candidate is Selected and the offer can be prepared
      appStatus = "selected";
    } else if (application.status === "rejected" || application.status === "selected") {
      // result changed after a rejection / hire: back into the process
      appStatus = "shortlisted";
    }
  }
  if (appStatus !== application.status) {
    await prisma.jobApplication.update({
      where: { id: application.id },
      data: appStatus === "selected" ? { status: appStatus, hiredAt: new Date() } : { status: appStatus },
    });
    await logApplicationEvent({
      applicationId: application.id,
      type: "status",
      from: application.status,
      to: appStatus,
      remarks: `From the result of ${levelLabel(updated)}`,
      session,
    });
    if (appStatus === "rejected" && body.sendRejectionEmail === true) {
      try {
        await sendApplicationRejectedEmail({
          fullName: application.fullName,
          email: application.email,
          jobTitle: application.jobTitle,
        });
      } catch (err) {
        console.error("Rejection email failed:", err);
      }
    }
  }

  // Optionally email the updated details to the candidate and panel
  const emails =
    body.sendEmails === true && updated.status === "scheduled"
      ? await sendInterviewEmails({ round: updated, application, isUpdate: true })
      : null;

  return NextResponse.json({ round: updated, applicationStatus: appStatus, emails });
}

// Remove a level (only the latest one, so levels stay in order)
export async function DELETE(_req, { params }) {
  const { error, session } = await requireModule("interviews");
  if (error) return error;
  // HR requirements: interviews are cancelled, not deleted, so their record and history stay.
  // Only the super admin can still delete one (e.g. created by mistake).
  if (!isSuperAdminSession(session)) {
    return badRequest("Interviews can't be deleted. Cancel the interview instead, so its record and history are kept.", 403);
  }
  const outdated = clientOutdated();
  if (outdated) return outdated;

  const { roundId } = await params;
  if (!OBJECT_ID_RE.test(roundId)) return badRequest("Not found", 404);
  const round = await prisma.interviewRound.findUnique({ where: { id: roundId } });
  if (!round) return badRequest("Not found", 404);

  const rounds = await roundsFor(round.applicationId);
  const latest = rounds[rounds.length - 1];
  if (latest.id !== round.id) {
    return badRequest("Only the latest level can be removed.");
  }

  await prisma.interviewRound.delete({ where: { id: roundId } });
  await logApplicationEvent({
    applicationId: round.applicationId,
    type: "interview_deleted",
    from: round.status,
    detail: levelLabel(round),
    roundId,
    session,
  });
  if (prisma.interviewFeedback) {
    await prisma.interviewFeedback.deleteMany({ where: { roundId } }).catch(() => {});
  }
  if (prisma.interviewChecklistItem) {
    await prisma.interviewChecklistItem.deleteMany({ where: { roundId } }).catch(() => {});
  }
  if (prisma.interviewNote) {
    await prisma.interviewNote.deleteMany({ where: { roundId } }).catch(() => {});
  }
  if (prisma.interviewerQuestion) {
    await prisma.interviewerQuestion.deleteMany({ where: { roundId } }).catch(() => {});
  }

  // Undo the effect of a rejection / hire that came from this level
  const application = await prisma.jobApplication.findUnique({ where: { id: round.applicationId } });
  if (application && (application.status === "rejected" || application.status === "selected")) {
    await prisma.jobApplication.update({
      where: { id: application.id },
      data: { status: "shortlisted" },
    });
    await logApplicationEvent({
      applicationId: application.id,
      type: "status",
      from: application.status,
      to: "shortlisted",
      remarks: `${levelLabel(round)} was deleted`,
      session,
    });
  }
  return NextResponse.json({ ok: true });
}
