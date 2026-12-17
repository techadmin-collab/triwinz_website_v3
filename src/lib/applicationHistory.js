// History (audit trail) of an application: status changes, decisions, interview scheduling,
// rescheduling, results and cancellations, with who did it and when.
import { prisma } from "./prisma";

/**
 * Record one event. Never throws: history must not block the change itself.
 * type: received | status | interview_scheduled | interview_rescheduled | interview_result
 *       | interview_cancelled | interview_deleted | hired
 */
export async function logApplicationEvent({
  applicationId,
  type,
  from = null,
  to = null,
  reasonCode = null,
  remarks = null,
  detail = null,
  roundId = null,
  session = null,
  userName = null,
}) {
  if (!prisma.applicationEvent || !applicationId) return;
  const asText = (v) => (v === null || v === undefined ? null : v instanceof Date ? v.toISOString() : String(v));
  try {
    await prisma.applicationEvent.create({
      data: {
        applicationId,
        type,
        fromValue: asText(from),
        toValue: asText(to),
        reasonCode: reasonCode || null,
        remarks: remarks || null,
        detail: detail || null,
        roundId: roundId || null,
        userId: session?.user?.id ? String(session.user.id) : null,
        userName: userName || session?.user?.name || session?.user?.email || "System",
      },
    });
  } catch (err) {
    console.error("Could not record application history:", err);
  }
}
