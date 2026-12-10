export type PushSubscriptionRecord = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

export function parsePushSubscription(body: unknown): PushSubscriptionRecord | null {
  if (!body || typeof body !== "object") return null;
  const record = body as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  if (typeof record.endpoint !== "string" || !record.endpoint.startsWith("https://")) return null;
  const p256dh = record.keys?.p256dh;
  const auth = record.keys?.auth;
  if (typeof p256dh !== "string" || p256dh.length < 8) return null;
  if (typeof auth !== "string" || auth.length < 8) return null;
  return {
    endpoint: record.endpoint,
    keys: { p256dh, auth },
  };
}
