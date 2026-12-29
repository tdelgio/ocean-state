"use client";

import { useState, useSyncExternalStore } from "react";

import { NOTIFICATION_COPY } from "@/lib/push/notification-copy";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function subscribe() {
  return () => {};
}

function notificationsSupported() {
  return (
    Boolean(publicKey) &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function EnableNotificationsButton() {
  const visible = useSyncExternalStore(subscribe, notificationsSupported, () => false);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!visible) return null;

  async function activate() {
    if (!publicKey) return;
    setPending(true);
    setStatus(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(NOTIFICATION_COPY.denied);
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(subscription),
      });
      setStatus(response.ok ? NOTIFICATION_COPY.enabled : NOTIFICATION_COPY.failed);
    } catch {
      setStatus(NOTIFICATION_COPY.failed);
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void activate()}
        disabled={pending}
        aria-label={pending ? NOTIFICATION_COPY.pending : NOTIFICATION_COPY.enable}
        className="text-primary underline-offset-4 transition-transform duration-150 hover:underline active:scale-[0.97] disabled:opacity-60 dark:text-primary"
      >
        {pending ? NOTIFICATION_COPY.pending : NOTIFICATION_COPY.enable}
      </button>
      {status ? <span className="font-medium text-muted-foreground dark:text-muted-foreground" role="status">{status}</span> : null}
    </span>
  );
}

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}
