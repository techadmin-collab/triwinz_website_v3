import { redirect } from "next/navigation";

// The pipeline now lives at the top of the Applications page.
export default async function PipelinePage({ searchParams }) {
  const params = await searchParams;
  const stage = typeof params?.stage === "string" ? params.stage : "";
  redirect(stage ? `/admin/applications?stage=${encodeURIComponent(stage)}` : "/admin/applications");
}
