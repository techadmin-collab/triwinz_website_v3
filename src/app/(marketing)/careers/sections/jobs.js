import { prisma } from "../../../../lib/prisma";
import { careerApiEnabled, careerFetch } from "../../../../lib/careerApi";

// Interview assessment questions are internal; never send them to the public pages
function publicJob(job) {
  if (!job) return job;
  // eslint-disable-next-line no-unused-vars
  const { assessmentCriteria, overallQuestions, ...rest } = job;
  return rest;
}

export async function getPublishedJobs() {
  if (careerApiEnabled()) {
    try {
      const { ok, status, data } = await careerFetch("/jobs");
      if (!ok) throw new Error(data?.error || `HTTP ${status}`);
      return (data.jobs || []).map(publicJob);
    } catch (error) {
      console.error("Career API: could not load jobs:", error);
      return [];
    }
  }

  const jobs = await prisma.job.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
  });
  return jobs.map(publicJob);
}

export async function getPublishedJobBySlug(slug) {
  if (careerApiEnabled()) {
    try {
      const { ok, status, data } = await careerFetch(`/jobs/${encodeURIComponent(slug)}`);
      if (status === 404) return null;
      if (!ok) throw new Error(data?.error || `HTTP ${status}`);
      return publicJob(data.job);
    } catch (error) {
      console.error("Career API: could not load job:", error);
      return null;
    }
  }

  const job = await prisma.job.findFirst({
    where: { slug, published: true },
  });
  return publicJob(job);
}
