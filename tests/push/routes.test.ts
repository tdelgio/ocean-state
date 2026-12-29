import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendNotification = vi.fn();

vi.mock("web-push", () => ({
  setVapidDetails: vi.fn(),
  sendNotification: (...args: unknown[]) => sendNotification(...args),
}));

vi.mock("@/lib/ocean/surf", () => ({
  getNoaaMauiTodayAmSurf: vi.fn(async () => ({
    north: "5-7",
    south: "1-3",
    west: "1-3",
    east: "7-10",
  })),
}));

vi.mock("@/lib/ocean/marine", () => ({
  getMauiTodayWaveDetails: vi.fn(async () => ({
    PHZ117: [
      { directionCardinal: "N", heightFt: 6, periodSec: 12 },
      { directionCardinal: "E", heightFt: 8, periodSec: 10 },
    ],
    PHZ118: [],
  })),
}));

vi.mock("@/lib/ocean/nws", () => ({
  getNwsForecastWindows: vi.fn(async (point: { latitude: number }) => {
    const speed = point.latitude === 20.941 ? 20 : point.latitude === 20.756 ? 8 : point.latitude === 20.872 ? 15 : 12;
    const cardinal = point.latitude === 20.756 ? "NE" : point.latitude === 20.872 ? "ENE" : "E";
    return [
      {
        startTime: "2026-12-11T20:00:00Z",
        windSpeedKt: speed,
        windDirectionCardinal: cardinal,
      },
      {
        startTime: "2026-12-11T23:00:00Z",
        windSpeedKt: speed + (point.latitude === 20.941 ? 1 : point.latitude === 20.756 ? 2 : point.latitude === 20.872 ? 2 : 1),
        windDirectionCardinal: cardinal,
      },
    ];
  }),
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
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T17:00:00Z"));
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
    vi.useRealTimers();
  });

  it("stores a valid subscription and rejects an invalid body", async () => {
    const ok = await subscribe(new Request("http://localhost/api/push/subscribe", { method: "POST", body: JSON.stringify(subscription) }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Cache-Control")).toBe("no-store");
    const invalid = await subscribe(new Request("http://localhost/api/push/subscribe", { method: "POST", body: JSON.stringify({ endpoint: "http://nope" }) }));
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("Cache-Control")).toBe("no-store");
    const malformed = await subscribe(new Request("http://localhost/api/push/subscribe", { method: "POST", body: "{" }));
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toEqual({ error: "invalid json" });
  });

  it("requires the send secret and VAPID keys", async () => {
    const missing = await send(new Request("http://localhost/api/push/send", { method: "POST" }));
    expect(missing.status).toBe(401);
    expect(missing.headers.get("Cache-Control")).toBe("no-store");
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
        body: JSON.stringify({ title: "Test", body: "Hello" }),
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const json = await response.json();
    expect(json).toMatchObject({ sent: 0, removed: 1, targeted: 1 });
    expect(sendNotification).toHaveBeenCalledOnce();
  });

  it("builds the four-shore forecast from NOAA surf, coastal waters, and hourly wind", async () => {
    const denied = await daily(new Request("http://localhost/api/push/daily"));
    expect(denied.status).toBe(401);
    expect(denied.headers.get("Cache-Control")).toBe("no-store");
    const response = await daily(new Request("http://localhost/api/push/daily", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const json = await response.json();
    expect(json.sent).toBe(0);
    expect(json.note.title).toBe("Maui Forecast");
    expect(json.note.body).toBe(
      [
        "North: Surf 5-7 ft · Ground swell 6 ft N · 12s · Ground swell 8 ft E · 10s  |  Wind E 20-21 kt",
        "South: Surf 1-3 ft  |  Wind NE 8-10 kt",
        "West: Surf 1-3 ft  |  Wind ENE 15-17 kt",
        "East: Surf 7-10 ft · Ground swell 6 ft N · 12s · Ground swell 8 ft E · 10s  |  Wind E 12-13 kt",
      ].join("\n"),
    );
    expect(sendNotification).not.toHaveBeenCalled();
  });
});
