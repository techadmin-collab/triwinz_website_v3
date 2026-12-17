// Server side of the recruitment pipeline: stage and state of many applications at once.
import { pipelineOf, PIPELINE_STAGES, PIPELINE_STATES } from "./pipeline";

/** { byId: Map(id -> { stage, state }), counts } for the applications matching `where` */
export async function pipelineFor(prisma, where) {
  const apps = await prisma.jobApplication.findMany({ where, select: { id: true, status: true } });
  const ids = apps.map((a) => a.id);
  const [rounds, screenings, offers] = await Promise.all([
    prisma.interviewRound && ids.length
      ? prisma.interviewRound.findMany({
          where: { applicationId: { in: ids } },
          select: { applicationId: true, level: true, status: true, roundType: true },
        })
      : Promise.resolve([]),
    prisma.hrScreening && ids.length
      ? prisma.hrScreening.findMany({
          where: { applicationId: { in: ids } },
          select: { applicationId: true, decision: true },
        })
      : Promise.resolve([]),
    prisma.jobOffer && ids.length
      ? prisma.jobOffer.findMany({
          where: { applicationId: { in: ids } },
          select: { applicationId: true, status: true, joiningStatus: true },
        })
      : Promise.resolve([]),
  ]);
  const offerByApp = new Map(offers.map((o) => [o.applicationId, o]));

  const roundsByApp = new Map();
  rounds.forEach((r) => {
    if (!roundsByApp.has(r.applicationId)) roundsByApp.set(r.applicationId, []);
    roundsByApp.get(r.applicationId).push(r);
  });
  const screeningByApp = new Map(screenings.map((s) => [s.applicationId, s]));

  const counts = { all: apps.length };
  [...PIPELINE_STAGES, ...PIPELINE_STATES].forEach((s) => (counts[s.key] = 0));
  const byId = new Map();
  apps.forEach((app) => {
    const result = pipelineOf(
      app,
      roundsByApp.get(app.id) || [],
      screeningByApp.get(app.id) || null,
      offerByApp.get(app.id) || null,
    );
    byId.set(app.id, result);
    if (result.state === "active") counts[result.stage] += 1;
    else counts[result.state] += 1;
  });
  return { byId, counts };
}

/** Ids in a pipeline view: a stage (active candidates) or a state (on_hold / rejected / withdrawn) */
export function idsInView(byId, view) {
  const ids = [];
  byId.forEach((value, id) => {
    if ((value.state === "active" && value.stage === view) || value.state === view) ids.push(id);
  });
  return ids;
}
