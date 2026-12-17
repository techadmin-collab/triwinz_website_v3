import { NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { requireAdmin } from "../../../../../../lib/requireAdmin";
import { hasModuleAccess } from "../../../../../../lib/permissions";
import { OBJECT_ID_RE } from "../../../../../../lib/interviews";

// GET -> the application's history, oldest first (Applications or Interviews access)
export async function GET(_req, { params }) {
  const { error, session } = await requireAdmin();
  if (error) return error;
  if (!hasModuleAccess(session, "applications") && !hasModuleAccess(session, "interviews")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  if (!OBJECT_ID_RE.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!prisma.applicationEvent) {
    return NextResponse.json(
      { error: 'History is not available yet. Run "npx prisma generate" and restart the server.' },
      { status: 503 },
    );
  }

  const events = await prisma.applicationEvent.findMany({
    where: { applicationId: id },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ events }, { headers: { "cache-control": "no-store" } });
}
