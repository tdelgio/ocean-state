import { sendNotification, setVapidDetails } from "web-push";

import { listSubscriptions, removeSubscription } from "./store";
import type { PushSubscriptionRecord } from "./subscription";
import type { VapidConfig } from "./vapid";

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  slots?: unknown;
  shores?: unknown;
};

export async function sendToSubscriptions(payload: PushPayload, vapid: VapidConfig, subscriptions = listSubscriptions()) {
  const records = await subscriptions;
  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  let sent = 0;
  let failed = 0;
  let removed = 0;

  for (const subscription of records) {
    try {
      await sendNotification(subscription, JSON.stringify(payload));
      sent += 1;
    } catch (error) {
      const statusCode = error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 0;
      if (statusCode === 404 || statusCode === 410) {
        await removeSubscription(subscription.endpoint);
        removed += 1;
      } else {
        failed += 1;
      }
    }
  }

  return { sent, failed, removed, targeted: records.length };
}

export function isStoredSubscription(value: PushSubscriptionRecord) {
  return value.endpoint.startsWith("https://") && value.keys.p256dh.length > 0 && value.keys.auth.length > 0;
}
