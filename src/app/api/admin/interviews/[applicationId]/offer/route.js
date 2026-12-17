import { NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { requireModule } from "../../../../../../lib/requireAdmin";
import { isAdminSession } from "../../../../../../lib/permissions";
import { OBJECT_ID_RE } from "../../../../../../lib/interviews";
import { CTC_TYPES } from "../../../../../../lib/hrScreening";
import { logApplicationEvent } from "../../../../../../lib/applicationHistory";
import { JOINING_STATUSES, OFFER_RESPONSES, serializeOffer } from "../../../../../../lib/offers";
import { badRequest, str } from "../../_server";

const has = (list, value) => list.some((o) => o.value === value);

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

/**
 * PUT { action, ... } -> the offer of an application, step by step:
 *   save     { offeredCtc, ctcType, expectedJoiningDate, remarks }  prepare / edit (before release)
 *   approve  admins only
 *   release  { releaseDate }
 *   response { response: accepted | declined | withdrawn, responseDate, responseRemarks }
 *   joining  { joiningStatus: pending | joined | dropped_out, expectedJoiningDate, actualJoiningDate, joiningRemarks }
 */
export async function PUT(req, { params }) {
  const { error, session } = await requireModule("interviews");
  if (error) return error;
  if (!prisma.jobOffer) {
    return badRequest('The database client is out of date. Run "npx prisma generate" and restart the server.', 503);
  }

  const { applicationId } = await params;
  if (!OBJECT_ID_RE.test(applicationId)) return badRequest("Not found", 404);
  const application = await prisma.jobApplication.findUnique({ where: { id: applicationId } });
  if (!application) return badRequest("Not found", 404);

  const body = await req.json().catch(() => ({}));
  const offer = await prisma.jobOffer.findUnique({ where: { applicationId } });
  const user = session?.user?.name || session?.user?.email || null;
  const admin = isAdminSession(session);

  const data = {};
  let event = null; // { type, from, to, remarks }
  let appStatus = null; // { status, reason }

  switch (body.action) {
    case "save": {
      if (!offer && application.status !== "selected") {
        return badRequest("An offer can be prepared after the Management Round decision is “Selected”.");
      }
      if (offer && !["draft", "approved"].includes(offer.status)) {
        return badRequest("This offer has been released, so its details can't be changed.");
      }
      data.offeredCtc = text(body.offeredCtc, 100);
      if (!data.offeredCtc) return badRequest("Please enter the offered CTC.");
      data.ctcType = has(CTC_TYPES, body.ctcType) ? body.ctcType : null;
      data.remarks = text(body.remarks, 2000);
      const joining = date(body.expectedJoiningDate);
      if (joining === undefined) return badRequest("Please enter a valid joining date.");
      data.expectedJoiningDate = joining;
      // an approved offer edited by staff needs approval again
      data.status = offer?.status === "approved" && admin ? "approved" : "draft";
      if (data.status === "draft") {
        data.approvedBy = null;
        data.approvedAt = null;
      }
      if (!offer) {
        data.preparedBy = user;
        event = { type: "offer", from: null, to: "draft", remarks: `Offered CTC: ${data.offeredCtc}` };
      } else if (offer.status !== data.status) {
        event = { type: "offer", from: offer.status, to: data.status, remarks: "Offer edited after approval" };
      }
      break;
    }
    case "approve": {
      if (!admin) return badRequest("Only admins can approve an offer.", 403);
      if (offer?.status !== "draft") return badRequest("There is no offer waiting for approval.");
      Object.assign(data, { status: "approved", approvedBy: user, approvedAt: new Date() });
      event = { type: "offer", from: "draft", to: "approved" };
      break;
    }
    case "release": {
      if (offer?.status !== "approved") return badRequest("The offer must be approved before it is released.");
      const released = date(body.releaseDate);
      if (released === undefined) return badRequest("Please enter a valid release date.");
      Object.assign(data, { status: "released", releaseDate: released || new Date(), releasedBy: user });
      event = { type: "offer", from: "approved", to: "released" };
      break;
    }
    case "response": {
      const canAnswer =
        offer &&
        (offer.status === "released" ||
          (["accepted", "declined", "withdrawn"].includes(offer.status) && !offer.actualJoiningDate));
      if (!canAnswer) return badRequest("The offer must be released before recording the candidate's response.");
      if (!has(OFFER_RESPONSES, body.response)) return badRequest("Please choose the candidate's response.");
      const answered = date(body.responseDate);
      if (answered === undefined) return badRequest("Please enter a valid date.");
      const remarks = text(body.responseRemarks, 2000);
      if (body.response !== "accepted" && !remarks) {
        return badRequest("Please add remarks: why did the candidate decline or withdraw?");
      }
      Object.assign(data, {
        status: body.response,
        responseDate: answered || new Date(),
        responseRemarks: remarks,
      });
      if (offer.status !== body.response) event = { type: "offer", from: offer.status, to: body.response, remarks };
      appStatus =
        body.response === "accepted"
          ? { status: "selected" }
          : { status: "withdrawn", reason: `Offer ${body.response}${remarks ? `: ${remarks}` : ""}` };
      break;
    }
    case "joining": {
      if (offer?.status !== "accepted") return badRequest("Joining can be tracked after the offer is accepted.");
      if (!has(JOINING_STATUSES, body.joiningStatus)) return badRequest("Please choose the joining status.");
      const expected = date(body.expectedJoiningDate);
      const actual = date(body.actualJoiningDate);
      if (expected === undefined || actual === undefined) return badRequest("Please enter valid dates.");
      const remarks = text(body.joiningRemarks, 2000);
      if (body.joiningStatus === "joined" && !actual) return badRequest("Please enter the actual joining date.");
      if (body.joiningStatus === "dropped_out" && !remarks) return badRequest("Please add remarks: why did the candidate drop out?");
      Object.assign(data, {
        joiningStatus: body.joiningStatus,
        expectedJoiningDate: expected,
        actualJoiningDate: body.joiningStatus === "joined" ? actual : null,
        joiningRemarks: remarks,
      });
      if ((offer.joiningStatus || "pending") !== body.joiningStatus) {
        event = { type: "joining", from: offer.joiningStatus || "pending", to: body.joiningStatus, remarks };
      }
      appStatus =
        body.joiningStatus === "dropped_out"
          ? { status: "withdrawn", reason: `Dropped out before joining: ${remarks}` }
          : { status: "selected" };
      break;
    }
    default:
      return badRequest("Unknown action");
  }

  const saved = offer
    ? await prisma.jobOffer.update({ where: { applicationId }, data })
    : await prisma.jobOffer.create({ data: { ...data, applicationId } });

  if (event) {
    await logApplicationEvent({ applicationId, ...event, detail: "Offer & joining", session });
  }

  // Keep the application status in step: withdrawn when the candidate declines, withdraws
  // or drops out; back to Selected if that is corrected.
  let applicationStatus = application.status;
  if (appStatus && appStatus.status !== application.status) {
    if (appStatus.status === "selected" && application.status !== "withdrawn") {
      // nothing to undo
    } else {
      await prisma.jobApplication.update({
        where: { id: applicationId },
        data:
          appStatus.status === "withdrawn"
            ? {
                status: "withdrawn",
                statusReason: appStatus.reason,
                statusReasonCode: null,
                statusReasonBy: user,
                statusReasonAt: new Date(),
              }
            : { status: "selected" },
      });
      await logApplicationEvent({
        applicationId,
        type: "status",
        from: application.status,
        to: appStatus.status,
        remarks: appStatus.reason || "From the offer",
        session,
      });
      applicationStatus = appStatus.status;
    }
  }

  return NextResponse.json({ offer: serializeOffer(saved), applicationStatus });
}
