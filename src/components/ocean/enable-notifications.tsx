"use client";

import { Bell, BellOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { NOTIFICATION_COPY } from "@/lib/push/notification-copy";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

type NoticeState = "checking" | "on" | "off" | "unsupported" | "ios-install";

export function EnableNotificationsButton() {
  const [state, setState] = useState<NoticeState>("checking");
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [panelTop, setPanelTop] = useState(0);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let cancelled = false;
    void readNoticeState().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!status) return;

    function placePanel() {
      const header = rootRef.current?.closest("header");
      setPanelTop((header?.getBoundingClientRect().bottom ?? 0) + 8);
    }

    function dismiss() {
      setStatus(null);
    }

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node) && !(event.target instanceof Element && event.target.closest("[data-notification-status]"))) {
        dismiss();
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") dismiss();
    }

    placePanel();
    window.addEventListener("resize", placePanel);
    window.addEventListener("scroll", placePanel, true);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", placePanel);
      window.removeEventListener("scroll", placePanel, true);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [status]);

  const enabled = state === "on";
  const label = pending
    ? NOTIFICATION_COPY.pending
    : enabled
      ? NOTIFICATION_COPY.disable
      : NOTIFICATION_COPY.enable;

  async function toggle() {
    if (pending) return;
    if (status) {
      setStatus(null);
      return;
    }

    if (state === "ios-install") {
      setStatus(NOTIFICATION_COPY.iosInstall);
      return;
    }
    if (state === "unsupported" || !publicKey) {
      setStatus(NOTIFICATION_COPY.unsupported);
      return;
    }

    setPending(true);
    try {
      if (enabled) {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        await subscription?.unsubscribe();
        setState("off");
        setStatus(NOTIFICATION_COPY.disabled);
        return;
      }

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
      if (!response.ok) {
        setStatus(NOTIFICATION_COPY.failed);
        return;
      }
      setState("on");
      setStatus(NOTIFICATION_COPY.enabled);
    } catch {
      setStatus(NOTIFICATION_COPY.failed);
    } finally {
      setPending(false);
    }
  }

  const Icon = enabled ? BellOff : Bell;

  return (
    <span ref={rootRef} className="inline-flex">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={pending || state === "checking"}
        aria-label={label}
        aria-pressed={enabled}
        aria-expanded={Boolean(status)}
        className="theme-toggle relative z-40 grid size-9 place-items-center rounded-full border text-foreground transition hover:-translate-y-0.5 hover:text-primary disabled:opacity-60 dark:text-foreground"
      >
        <Icon className="size-4" aria-hidden />
      </button>
      {status ? (
        <span
          data-notification-status
          className="fixed inset-x-3 z-50 mx-auto flex max-w-sm items-start gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left text-xs font-medium leading-4 text-foreground shadow-card"
          style={{ top: panelTop }}
          role="status"
        >
          <span className="min-w-0 flex-1">{status}</span>
          <button
            type="button"
            aria-label="Dismiss notification message"
            onClick={() => setStatus(null)}
            className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ) : null}
    </span>
  );
}

async function readNoticeState(): Promise<NoticeState> {
  if (needsIosInstall()) return "ios-install";
  if (!notificationsSupported()) return "unsupported";
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    return subscription && Notification.permission === "granted" ? "on" : "off";
  } catch {
    return "off";
  }
}

function notificationsSupported() {
  return (
    Boolean(publicKey) &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function needsIosInstall() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (!ios) return false;
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = "standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return !standalone && !iosStandalone;
}

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}
