import { describe, expect, it } from "vitest";

import { bearerMatches } from "../../src/lib/push/auth";
import { parsePushSubscription } from "../../src/lib/push/subscription";

const valid = {
  endpoint: "https://push.example.test/subscription/1",
  keys: { p256dh: "p256dh-key-value", auth: "auth-key-value" },
};

describe("parsePushSubscription", () => {
  it("accepts an https subscription with both keys", () => {
    expect(parsePushSubscription(valid)).toEqual(valid);
  });

  it("rejects missing keys, short keys, and non-https endpoints", () => {
    expect(parsePushSubscription(null)).toBeNull();
    expect(parsePushSubscription({})).toBeNull();
    expect(parsePushSubscription({ endpoint: "http://push.example.test/a", keys: valid.keys })).toBeNull();
    expect(parsePushSubscription({ endpoint: valid.endpoint, keys: { p256dh: "short", auth: valid.keys.auth } })).toBeNull();
    expect(parsePushSubscription({ endpoint: valid.endpoint })).toBeNull();
  });
});

describe("bearerMatches", () => {
  it("matches only the exact bearer secret", () => {
    expect(bearerMatches("Bearer secret-value", "secret-value")).toBe(true);
    expect(bearerMatches("Bearer wrong", "secret-value")).toBe(false);
    expect(bearerMatches(null, "secret-value")).toBe(false);
    expect(bearerMatches("Bearer secret-value", undefined)).toBe(false);
  });
});
