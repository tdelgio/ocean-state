"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { formatObservationAge, observationAgeMinutes } from "@/lib/ocean/source-age";

export function ServiceWorkerRegister() {
  const router = useRouter();

  useEffect(() => {
    refreshObservationAges();
    const ageTimer = window.setInterval(refreshObservationAges, 60_000);

    if (!("serviceWorker" in navigator)) {
      return () => window.clearInterval(ageTimer);
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("sw") === "off") {
      void disableServiceWorker();
      return () => window.clearInterval(ageTimer);
    }
    if (params.get("sw") === "on") {
      window.localStorage.removeItem("ocean-state-sw-disabled");
    }
    if (window.localStorage.getItem("ocean-state-sw-disabled") === "1") {
      return () => window.clearInterval(ageTimer);
    }

    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshed = false;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "ocean-state-page-updated" || refreshed) return;
      refreshed = true;
      router.refresh();
    };
    const onControllerChange = () => {
      if (!hadController) return;
      if (sessionStorage.getItem("ocean-state-sw-reloaded") === "1") return;
      sessionStorage.setItem("ocean-state-sw-reloaded", "1");
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((registration) => registration.update())
      .catch(() => undefined);

    return () => {
      window.clearInterval(ageTimer);
      navigator.serviceWorker.removeEventListener("message", onMessage);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, [router]);

  return null;
}

async function disableServiceWorker() {
  window.localStorage.setItem("ocean-state-sw-disabled", "1");
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
  const url = new URL(window.location.href);
  url.searchParams.delete("sw");
  window.location.replace(url.toString());
}

function refreshObservationAges() {
  for (const node of document.querySelectorAll<HTMLElement>("[data-observed-at]")) {
    const observedAt = node.dataset.observedAt;
    if (!observedAt) continue;
    const age = formatObservationAge(observationAgeMinutes({ observedAt }));
    if (!age) continue;
    const suffix = node.dataset.ageSuffix ?? "";
    node.textContent = `${age}${suffix}`;
  }
}
