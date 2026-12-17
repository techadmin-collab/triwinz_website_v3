import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { requireModule } from "../../../../lib/requireAdmin";
import { getStage, liveRounds } from "../../../../lib/interviews";
import { clientOutdated } from "./_server";

// Everyone in the hiring process: shortlisted candidates + anyone with interview levels
export async function GET() {
  const { error } = await requireModule("interviews");
  if (error) return error;
  const outdated = clientOutdated();
  if (outdated) return outdated;

  const rounds = await prisma.interviewRound.findMany({ orderBy: { level: "asc" } });
  const byApp = new Map();
  rounds.forEach((r) => {
    if (!byApp.has(r.applicationId)) byApp.set(r.applicationId, []);
    byApp.get(r.applicationId).push(r);
  });

  const applications = await prisma.jobApplication.findMany({
    where: {
      OR: [
        { status: "shortlisted" },
        { id: { in: [...byApp.keys()] } },
      ],
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      jobSlug: true,
      jobTitle: true,
      status: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const items = applications.map((app) => {
    const appRounds = byApp.get(app.id) || [];
    const live = liveRounds(appRounds);
    const latest = live[live.length - 1] || appRounds[appRounds.length - 1] || null;
    return {
      ...app,
      levels: appRounds.length,
      interviewerIds: [...new Set(appRounds.flatMap((r) => r.interviewerIds))],
      latest: latest && {
        id: latest.id,
        level: latest.level,
        title: latest.title,
        roundType: latest.roundType || null,
        completedAt: latest.completedAt || null,
        rescheduleCount: latest.rescheduleCount || 0,
        status: latest.status,
        scheduledAt: latest.scheduledAt,
        mode: latest.mode,
        interviewerIds: latest.interviewerIds,
        interviewerNames: latest.interviewerNames,
      },
      stage: getStage(app, appRounds),
    };
  });

  return NextResponse.json({ items });
}
