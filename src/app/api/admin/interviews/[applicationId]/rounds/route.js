import { NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { requireModule } from "../../../../../../lib/requireAdmin";
import {
  OBJECT_ID_RE,
  levelLabel,
  liveRounds,
  nextRoundType,
  roundTypeMeta,
} from "../../../../../../lib/interviews";
import { logApplicationEvent } from "../../../../../../lib/applicationHistory";
import {
  clientOutdated,
  badRequest,
  resolveInterviewers,
  parseRoundDetails,
  roundsFor,
} from "../../_server";
import { CHECKLIST_MAX_ITEMS, cleanChecklistText } from "../../../../../../lib/interviewChecklist";
import { sendInterviewEmails } from "../../../../../../lib/interviewEmails";

// Schedule the next round: Technical Round 1 (after the HR screening is Shortlisted),
// Technical Round 2 (offline) and the Management Round, each after the previous one is Shortlisted
export async function POST(req, { params }) {
  const { error, session } = await requireModule("interviews");
  if (error) return error;
  const outdated = clientOutdated();
  if (outdated) return outdated;

  const { applicationId } = await params;
  if (!OBJECT_ID_RE.test(applicationId)) return badRequest("Not found", 404);

  const application = await prisma.jobApplication.findUnique({ where: { id: applicationId } });
  if (!application) return badRequest("Not found", 404);
  if (application.status === "selected") return badRequest("This candidate is already hired.");
  if (application.status === "rejected" || application.status === "archived") {
    return badRequest("This candidate has been rejected.");
  }
  if (application.status === "duplication") {
    return badRequest("This application is marked as Duplication.");
  }
  if (application.status === "withdrawn") {
    return badRequest("This candidate has withdrawn.");
  }

  const rounds = await roundsFor(applicationId);
  const latest = rounds[rounds.length - 1]; // highest level, for numbering
  const live = liveRounds(rounds);
  const nextType = nextRoundType(rounds);
  if (nextType === false) {
    return badRequest(
      `${levelLabel(live[live.length - 1])} needs the decision “Shortlisted” before the next round can be scheduled.`,
    );
  }
  if (nextType === null) {
    return badRequest("The Management Round is done. Hire the candidate instead.");
  }
  if (nextType === "tech_1" && live.length === 0) {
    const screening = prisma.hrScreening
      ? await prisma.hrScreening.findUnique({ where: { applicationId } })
      : null;
    if (screening?.decision !== "shortlisted") {
      return badRequest(
        "Record the HR telephonic screening as “Shortlisted” before scheduling Technical Round 1.",
      );
    }
  }

  const body = await req.json();
  if (body.roundType && body.roundType !== nextType) {
    return badRequest(`The next round for this candidate is ${roundTypeMeta(nextType).label}.`);
  }
  const people = await resolveInterviewers(body.interviewerIds);
  if (people.error) return badRequest(people.error);
  const details = parseRoundDetails(body);
  if (details.error) return badRequest(details.error);
  if (nextType === "tech_2") {
    // Technical Round 2 is always offline
    details.data.mode = "in_person";
    details.data.meetingLink = null;
    if (!details.data.location) return badRequest("Technical Round 2 is offline. Add the office location.");
  }

  const round = await prisma.interviewRound.create({
    data: {
      ...details.data,
      applicationId,
      jobSlug: application.jobSlug,
      level: (latest?.level || 0) + 1,
      roundType: nextType,
      interviewerIds: people.ids,
      interviewerNames: people.names,
      status: "scheduled",
    },
  });

  await logApplicationEvent({
    applicationId,
    type: "interview_scheduled",
    to: round.scheduledAt,
    detail: levelLabel(round),
    roundId: round.id,
    session,
  });

  // Optional checklist typed while scheduling
  const checklist = Array.isArray(body.checklist)
    ? body.checklist.map(cleanChecklistText).filter(Boolean).slice(0, CHECKLIST_MAX_ITEMS)
    : [];
  if (checklist.length && prisma.interviewChecklistItem) {
    await prisma.interviewChecklistItem.createMany({
      data: checklist.map((text) => ({
        roundId: round.id,
        applicationId,
        text,
        addedBy: "admin",
        addedByName: session?.user?.name || "TriWinz team",
      })),
    });
  }

  // Anyone being interviewed counts as shortlisted
  if (["new", "under_review", "reviewed", "further_evaluation", "next_step", "on_hold"].includes(application.status)) {
    await prisma.jobApplication.update({
      where: { id: applicationId },
      data: { status: "shortlisted" },
    });
    await logApplicationEvent({
      applicationId,
      type: "status",
      from: application.status,
      to: "shortlisted",
      remarks: `Interview ${levelLabel(round)} scheduled`,
      session,
    });
  }

  // Invite the candidate and the panel (on by default; needs a date & time)
  const emails = body.sendEmails === false ? null : await sendInterviewEmails({ round, application });

  return NextResponse.json({ ...round, emails }, { status: 201 });
}
