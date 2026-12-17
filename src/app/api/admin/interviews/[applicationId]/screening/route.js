import { NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { requireModule } from "../../../../../../lib/requireAdmin";
import { isAdminSession } from "../../../../../../lib/permissions";
import { OBJECT_ID_RE, liveRounds } from "../../../../../../lib/interviews";
import { REJECTION_REASON_VALUES } from "../../../../../../lib/applicationStatus";
import { sendApplicationRejectedEmail } from "../../../../../../lib/sendApplicationEmails";
import { logApplicationEvent } from "../../../../../../lib/applicationHistory";
import {
  CALL_STATUSES,
  CTC_TYPES,
  SCREENING_DECISIONS,
  serializeScreening,
} from "../../../../../../lib/hrScreening";
import { badRequest, roundsFor, str } from "../../_server";

const has = (list, value) => list.some((o) => o.value === value);
const LIMIT = 2000;

function text(value, max = 200) {
  const v = str(value);
  return v ? v.slice(0, max) : null;
}

// "2026-12-18" (IST) or a full ISO string -> Date | null | undefined (invalid)
function date(value) {
  if (!value) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+05:30` : value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

// PUT -> save the HR telephonic screening of an application
export async function PUT(req, { params }) {
  const { error, session } = await requireModule("interviews");
  if (error) return error;
  if (!prisma.hrScreening) {
    return badRequest('The database client is out of date. Run "npx prisma generate" and restart the server.', 503);
  }

  const { applicationId } = await params;
  if (!OBJECT_ID_RE.test(applicationId)) return badRequest("Not found", 404);
  const application = await prisma.jobApplication.findUnique({ where: { id: applicationId } });
  if (!application) return badRequest("Not found", 404);

  const body = await req.json().catch(() => ({}));
  const existing = await prisma.hrScreening.findUnique({ where: { applicationId } });

  const data = {
    callStatus: has(CALL_STATUSES, body.callStatus) ? body.callStatus : null,
    currentCtc: text(body.currentCtc),
    currentCtcType: has(CTC_TYPES, body.currentCtcType) ? body.currentCtcType : null,
    expectedCtc: text(body.expectedCtc),
    noticePeriod: text(body.noticePeriod),
    remarks: text(body.remarks, LIMIT),
    assignedHr: text(body.assignedHr),
    updatedBy: session?.user?.name || session?.user?.email || null,
  };
  for (const key of ["dateCalled", "screeningDate", "nextFollowUpDate"]) {
    const d = date(body[key]);
    if (d === undefined) return badRequest("Please enter a valid date.");
    data[key] = d;
  }

  const decision = has(SCREENING_DECISIONS, body.decision) ? body.decision : "pending";
  const previous = existing?.decision || "pending";
  const decisionChanged = decision !== previous;

  if (decisionChanged) {
    const live = liveRounds(await roundsFor(applicationId));
    if (live.length) {
      return badRequest("Technical Round 1 is already scheduled, so the screening decision can't be changed.");
    }
  }
  if (decision === "rejected") {
    if (!REJECTION_REASON_VALUES.includes(body.decisionReasonCode)) {
      return badRequest("Please choose a reason for rejecting.");
    }
    if (!data.remarks) return badRequest("Please add remarks for the rejection.");
  }
  if (decision === "on_hold" && !data.remarks) return badRequest("Please add remarks: why is the candidate on hold?");
  data.decision = decision;
  data.decisionReasonCode = decision === "rejected" ? body.decisionReasonCode : null;

  const screening = await prisma.hrScreening.upsert({
    where: { applicationId },
    update: data,
    create: { ...data, applicationId },
  });

  let applicationStatus = application.status;
  if (decisionChanged) {
    await logApplicationEvent({
      applicationId,
      type: "screening",
      from: previous,
      to: decision,
      reasonCode: data.decisionReasonCode,
      remarks: data.remarks,
      detail: "HR telephonic screening",
      session,
    });

    // Keep the CV status in step with the screening decision. Only admins can reject;
    // for staff the candidate is marked for rejection.
    let next = null;
    if (decision === "rejected") next = isAdminSession(session) ? "rejected" : "marked_for_rejection";
    else if (decision === "on_hold") next = "on_hold";
    else if (decision === "shortlisted" && application.status !== "selected") next = "shortlisted";

    if (next && next !== application.status) {
      const reasonData =
        next === "shortlisted"
          ? {}
          : {
              statusReason: data.remarks,
              statusReasonCode: decision === "rejected" ? data.decisionReasonCode : null,
              statusReasonBy: data.updatedBy,
              statusReasonAt: new Date(),
            };
      await prisma.jobApplication.update({
        where: { id: applicationId },
        data: { status: next, ...reasonData },
      });
      await logApplicationEvent({
        applicationId,
        type: "status",
        from: application.status,
        to: next,
        reasonCode: reasonData.statusReasonCode,
        remarks: "From the HR telephonic screening",
        session,
      });
      applicationStatus = next;

      if (next === "rejected" && body.sendRejectionEmail === true) {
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
  }

  return NextResponse.json({ screening: serializeScreening(screening), applicationStatus });
}
