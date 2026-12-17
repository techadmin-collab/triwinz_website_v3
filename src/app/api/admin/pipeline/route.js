import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { requireModule } from "../../../../lib/requireAdmin";
import { decisionLabel, interviewStatusOf, levelLabel, liveRounds } from "../../../../lib/interviews";
import { PIPELINE_STAGES, PIPELINE_STATES, pipelineOf } from "../../../../lib/pipeline";

// GET -> every application with its pipeline stage and state, plus the counts per stage
export async function GET() {
  const { error } = await requireModule("applications");
  if (error) return error;

  const [applications, rounds, screenings] = await Promise.all([
    prisma.jobApplication.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        jobSlug: true,
        jobTitle: true,
        status: true,
        statusReason: true,
        statusReasonCode: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.interviewRound ? prisma.interviewRound.findMany({ orderBy: { level: "asc" } }) : Promise.resolve([]),
    prisma.hrScreening ? prisma.hrScreening.findMany() : Promise.resolve([]),
  ]);

  const roundsByApp = new Map();
  rounds.forEach((r) => {
    if (!roundsByApp.has(r.applicationId)) roundsByApp.set(r.applicationId, []);
    roundsByApp.get(r.applicationId).push(r);
  });
  const screeningByApp = new Map(screenings.map((s) => [s.applicationId, s]));

  const counts = { all: applications.length };
  [...PIPELINE_STAGES, ...PIPELINE_STATES].forEach((s) => (counts[s.key] = 0));

  const items = applications.map((app) => {
    const appRounds = roundsByApp.get(app.id) || [];
    const screening = screeningByApp.get(app.id) || null;
    const { stage, state } = pipelineOf(app, appRounds, screening);
    if (state === "active") counts[stage] += 1;
    else counts[state] += 1;

    const live = liveRounds(appRounds);
    const last = live[live.length - 1] || null;
    return {
      ...app,
      stage,
      state,
      screeningDecision: screening?.decision || null,
      nextFollowUpDate: screening?.nextFollowUpDate || null,
      latestRound: last
        ? {
            label: levelLabel(last),
            scheduledAt: last.scheduledAt,
            interviewStatus: interviewStatusOf(last).label,
            decision: decisionLabel(last),
            interviewerNames: last.interviewerNames,
          }
        : null,
    };
  });

  return NextResponse.json({ items, counts }, { headers: { "cache-control": "no-store" } });
}
