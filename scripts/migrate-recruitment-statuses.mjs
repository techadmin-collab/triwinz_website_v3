// One-time update for the new CV statuses (HR requirements):
//   "next_step" -> "further_evaluation" (the note is kept)
//   "duplication" -> "rejected" with the reason "Duplicate application" (status removed)
// Run once from the project folder:  node scripts/migrate-recruitment-statuses.mjs
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

try {
  const result = await prisma.jobApplication.updateMany({
    where: { status: "next_step" },
    data: { status: "further_evaluation" },
  });
  console.log(`Moved ${result.count} application(s) from "Next step" to "Further evaluation required".`);
  const dup = await prisma.jobApplication.updateMany({
    where: { status: "duplication" },
    data: { status: "rejected", statusReasonCode: "duplicate_application" },
  });
  console.log(`Moved ${dup.count} application(s) from "Duplication" to "Rejected" (Duplicate application).`);
} catch (err) {
  console.error("Migration failed:", err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
