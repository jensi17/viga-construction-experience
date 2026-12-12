import { MongoClient, type Collection, type Db } from "mongodb";

/**
 * Server-only MongoDB access. The client is cached on `globalThis` so hot reloads in dev and warm
 * serverless invocations on Vercel reuse one connection pool instead of opening one per request.
 */

export type InquiryDoc = {
  submissionId: string;
  name: string;
  email: string;
  company: string;
  projectType: string;
  message: string;
  status: "new" | "read" | "replied" | "archived";
  createdAt: Date; // stored as a BSON date = UTC instant
  emailSentAt: Date | null;
};

export type RateLimitDoc = { key: string; count: number; expiresAt: Date };

export class NotConfiguredError extends Error {}

type Cache = { client?: Promise<MongoClient>; ready?: Promise<Db> };
const g = globalThis as unknown as { __vigaMongo?: Cache };
const cache: Cache = (g.__vigaMongo ??= {});

function getClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new NotConfiguredError("MONGODB_URI is not set");
  if (!cache.client) {
    cache.client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      appName: "viga-site",
    })
      .connect()
      .catch((err) => {
        cache.client = undefined; // allow a later request to retry
        cache.ready = undefined;
        throw err;
      });
  }
  return cache.client;
}

export function getDb(): Promise<Db> {
  if (!cache.ready) {
    cache.ready = getClient()
      .then(async (client) => {
        const db = client.db(process.env.MONGODB_DB_NAME || "viga");
        // Index creation is best-effort: a user without createIndex privileges must not block saving
        // inquiries. Failures are logged (type + code only) and retried on the next cold start.
        await Promise.all([
          db.collection("inquiries").createIndex({ submissionId: 1 }, { unique: true }),
          db.collection("inquiries").createIndex({ createdAt: -1 }),
          db.collection("inquiries").createIndex({ status: 1, createdAt: -1 }),
          db.collection("rate_limits").createIndex({ key: 1 }, { unique: true }),
          db.collection("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }), // TTL cleanup
        ]).catch((err: { name?: string; code?: number; codeName?: string }) =>
          console.error("[mongodb] index setup failed:", err?.name, err?.code ?? "", err?.codeName ?? ""),
        );
        return db;
      })
      .catch((err) => {
        cache.ready = undefined;
        throw err;
      });
  }
  return cache.ready;
}

export async function inquiries(): Promise<Collection<InquiryDoc>> {
  return (await getDb()).collection<InquiryDoc>("inquiries");
}
export async function rateLimits(): Promise<Collection<RateLimitDoc>> {
  return (await getDb()).collection<RateLimitDoc>("rate_limits");
}
