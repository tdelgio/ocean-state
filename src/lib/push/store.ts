import type { PushSubscriptionRecord } from "./subscription";

/**
 * Push subscriptions need a durable store on Vercel. Each serverless instance
 * has its own memory, so the in-memory fallback does NOT survive another
 * instance, a cold start, or a new deployment.
 *
 * When KV_REST_API_URL + KV_REST_API_TOKEN, or UPSTASH_REDIS_REST_URL +
 * UPSTASH_REDIS_REST_TOKEN, are set, subscriptions are stored in Upstash Redis.
 * Do not provision that service from this repo. See README for the manual
 * Vercel Marketplace steps.
 */

const MEMORY_KEY = "__oceanStatePushSubscriptions";
const REDIS_SET = "ocean-state:push:endpoints";

type MemoryGlobal = typeof globalThis & {
  [MEMORY_KEY]?: Map<string, PushSubscriptionRecord>;
  __oceanStatePushStoreWarned?: boolean;
};

function memoryMap() {
  const holder = globalThis as MemoryGlobal;
  if (!holder[MEMORY_KEY]) holder[MEMORY_KEY] = new Map();
  return holder[MEMORY_KEY];
}

function redisEnv() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

function warnMemoryStore() {
  const holder = globalThis as MemoryGlobal;
  if (holder.__oceanStatePushStoreWarned) return;
  holder.__oceanStatePushStoreWarned = true;
  console.warn(
    "Ocean State push store is in-memory only. Subscriptions do not persist across Vercel serverless instances. Set Upstash Redis env vars to persist them.",
  );
}

async function redisClient() {
  const env = redisEnv();
  if (!env) return null;
  const { Redis } = await import("@upstash/redis");
  return new Redis({ url: env.url, token: env.token });
}

function redisItemKey(endpoint: string) {
  return `ocean-state:push:sub:${encodeURIComponent(endpoint)}`;
}

export async function saveSubscription(subscription: PushSubscriptionRecord) {
  const redis = await redisClient();
  if (!redis) {
    warnMemoryStore();
    memoryMap().set(subscription.endpoint, subscription);
    return;
  }
  await redis.sadd(REDIS_SET, subscription.endpoint);
  await redis.set(redisItemKey(subscription.endpoint), subscription);
}

export async function listSubscriptions(): Promise<PushSubscriptionRecord[]> {
  const redis = await redisClient();
  if (!redis) {
    warnMemoryStore();
    return [...memoryMap().values()];
  }
  const endpoints = await redis.smembers<string[]>(REDIS_SET);
  if (!endpoints?.length) return [];
  const records = await Promise.all(endpoints.map((endpoint) => redis.get<PushSubscriptionRecord>(redisItemKey(endpoint))));
  return records.filter((record): record is PushSubscriptionRecord => Boolean(record?.endpoint && record.keys?.p256dh && record.keys?.auth));
}

export async function removeSubscription(endpoint: string) {
  const redis = await redisClient();
  if (!redis) {
    warnMemoryStore();
    memoryMap().delete(endpoint);
    return;
  }
  await redis.srem(REDIS_SET, endpoint);
  await redis.del(redisItemKey(endpoint));
}

export function resetMemoryStoreForTests() {
  memoryMap().clear();
  (globalThis as MemoryGlobal).__oceanStatePushStoreWarned = false;
}
