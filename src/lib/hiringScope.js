// Keeps the website's hiring queries inside one company when they run against the
// Career app database (which holds many companies). Every read, update and delete is
// limited to that company, and every new record is stamped with it.

// Prisma model names of the hiring data that lives in the Career app database
export const HIRING_MODELS = [
  "Job",
  "JobApplication",
  "ApplicationEvent",
  "Interviewer",
  "InterviewerSlot",
  "InterviewRound",
  "InterviewReschedule",
  "HrScreening",
  "JobOffer",
  "InterviewFeedback",
  "InterviewChecklistItem",
  "InterviewerQuestion",
  "InterviewNote",
];

// The same names as they appear on the client: prisma.job, prisma.jobApplication, ...
export const HIRING_DELEGATES = HIRING_MODELS.map((m) => m[0].toLowerCase() + m.slice(1));

const stamp = (data, companyId) => ({ ...(data || {}), companyId });

/** Returns a copy of the query arguments limited to / stamped with companyId. */
export function scopeArgs(operation, args, companyId) {
  const a = { ...(args || {}) };
  switch (operation) {
    // unique lookups: extra fields are allowed next to the unique key
    case "findUnique":
    case "findUniqueOrThrow":
    case "update":
    case "delete":
      a.where = { ...(a.where || {}), companyId };
      break;
    case "upsert":
      a.where = { ...(a.where || {}), companyId };
      a.create = stamp(a.create, companyId);
      break;
    case "create":
      a.data = stamp(a.data, companyId);
      break;
    case "createMany":
    case "createManyAndReturn":
      a.data = (Array.isArray(a.data) ? a.data : [a.data]).map((d) => stamp(d, companyId));
      break;
    // findFirst, findMany, count, aggregate, groupBy, updateMany, deleteMany, ...
    default:
      a.where = a.where ? { AND: [a.where, { companyId }] } : { companyId };
  }
  // a company's records never move to another company
  if (a.data && !Array.isArray(a.data) && operation !== "create" && "companyId" in a.data && a.data.companyId !== companyId) {
    a.data = { ...a.data, companyId };
  }
  if (a.update && "companyId" in a.update) a.update = { ...a.update, companyId };
  return a;
}
