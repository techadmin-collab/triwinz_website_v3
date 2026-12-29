import { PrismaClient } from "@prisma/client";
import { HIRING_DELEGATES, HIRING_MODELS, scopeArgs } from "./hiringScope";

// Website database: blogs, case studies, contacts, team, training, admin users, system issues.
// Hiring data (jobs, applications, interviews, panel, offers) can instead live in the Career
// app database: set CAREER_DATABASE_URL and CAREER_COMPANY_ID. Then prisma.job,
// prisma.jobApplication, ... read and write there, limited to that company, and everything
// else stays in this website's database. With them unset, everything uses MONGODB_URI as before.

const globalForPrisma = global;
const OBJECT_ID = /[a-f0-9]{24}/i;

function createWebsiteClient() {
  return new PrismaClient();
}

function createHiringClient() {
  const url = process.env.CAREER_DATABASE_URL;
  if (!url) return null;
  // accepts the bare id or the whole company page URL pasted from the Career app
  const companyId = (String(process.env.CAREER_COMPANY_ID || "").match(OBJECT_ID) || [])[0];
  if (!companyId) {
    throw new Error(
      `CAREER_COMPANY_ID is ${process.env.CAREER_COMPANY_ID ? "not a valid id" : "empty"}. Set it to the TriWinz company's 24-character id from the Career app (Platform -> company page URL).`,
    );
  }
  const models = new Set(HIRING_MODELS);
  return new PrismaClient({ datasourceUrl: url }).$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          return query(models.has(model) ? scopeArgs(operation, args, companyId) : args);
        },
      },
    },
  });
}

function createClient() {
  const website = createWebsiteClient();
  const hiring = createHiringClient();
  if (!hiring) return website;

  const delegates = new Set(HIRING_DELEGATES);
  return new Proxy(website, {
    get(target, prop) {
      if (delegates.has(prop)) return hiring[prop];
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export const prisma = globalForPrisma.prisma || createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
