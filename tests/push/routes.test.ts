import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendNotification = vi.fn();

vi.mock("web-push", () => ({
  setVapidDetails: vi.fn(),
  sendNotification: (...args: unknown[]) => sendNotification(...args),
}));

vi.mock("@/lib/ocean/ndbc", () => ({
  getNdbcObservations: vi.fn(async (stationId: string) => ({
    wind: {
      speedKt: stationId === "51001" ? 17 : null,
      gustKt: stationId === "51001" ? 22 : null,
      directionDeg: 45,
      directionCardinal: "NE",
      source: { status: stationId === "51001" ? "live" : "missing" },
    },
    swell: {
      heightFt: stationId === "51001" ? 4.9 : null,
      dominantPeriodSec: stationId === "51001" ? 8 : null,
      directionDeg: 0,
      directionCardinal: "N",
      source: { status: stationId === "51001" ? "live" : "missing" },
    },
  })),
}));

import { GET as daily } from "../../src/app/api/push/daily/route";
import { POST as send } from "../../src/app/api/push/send/route";
import { POST as subscribe } from "../../src/app/api/push/subscribe/route";
import { resetMemoryStoreForTests } from "../../src/lib/push/store";

const subscription = {
  endpoint: "https://push.example.test/subscription/1",
  keys: { p256dh: "p256dh-key-value", auth: "auth-key-value" },
};

describe("push routes", () => {
  beforeEach(() => {
    resetMemoryStoreForTests();
    sendNotification.mockReset();
    process.env.PUSH_SEND_SECRET = "send-secret";
    process.env.CRON_SECRET = "cron-secret";
    process.env.VAPID_PUBLIC_KEY = "public-key";
    process.env.VAPID_PRIVATE_KEY = "private-key";
    process.env.VAPID_SUBJECT = "mailto:feedback@oceanstate.live";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
  });

  afterEach(() => {
    resetMemoryStoreForTests();
  });

  it("stores a valid subscription and rejects an invalid body", async () => {
    const ok = await subscribe(new Request("http://localhost/api/push/subscribe", { method: "POST", body: JSON.stringify(subscription) }));
    expect(ok.status).toBe(200);
    const invalid = await subscribe(new Request("http://localhost/api/push/subscribe", { method: "POST", body: JSON.stringify({ endpoint: "http://nope" }) }));
    expect(invalid.status).toBe(400);
  });

  it("requires the send secret and VAPID keys", async () => {
    const missing = await send(new Request("http://localhost/api/push/send", { method: "POST" }));
    expect(missing.status).toBe(401);
    const wrong = await send(new Request("http://localhost/api/push/send", { method: "POST", headers: { authorization: "Bearer wrong" } }));
    expect(wrong.status).toBe(401);

    delete process.env.VAPID_PRIVATE_KEY;
    const noVapid = await send(new Request("http://localhost/api/push/send", { method: "POST", headers: { authorization: "Bearer send-secret" }, body: "{}" }));
    expect(noVapid.status).toBe(503);
  });

  it("sends only through the mocked web-push client and drops gone subscriptions", async () => {
    await subscribe(new Request("http://localhost/api/push/subscribe", { method: "POST", body: JSON.stringify(subscription) }));
    sendNotification.mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 }));
    const response = await send(
      new Request("http://localhost/api/push/send", {
        method: "POST",
        headers: { authorization: "Bearer send-secret", "content-type": "application/json" },
        body: JSON.stringify({ title: "Prueba", body: "Hola" }),
      }),
    );
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toMatchObject({ sent: 0, removed: 1, targeted: 1 });
    expect(sendNotification).toHaveBeenCalledOnce();
  });

  it("builds the live-shaped daily note without sending when the cron secret is valid and nobody is subscribed", async () => {
    const denied = await daily(new Request("http://localhost/api/push/daily"));
    expect(denied.status).toBe(401);
    const response = await daily(new Request("http://localhost/api/push/daily", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.sent).toBe(0);
    expect(json.note.body).toContain("Medido ahora:");
    expect(json.note.body).toContain("Estimado:");
    expect(json.note.slots).toHaveLength(3);
    expect(json.note.observedFrom).toBe("51001");
    expect(sendNotification).not.toHaveBeenCalled();
  });
});
