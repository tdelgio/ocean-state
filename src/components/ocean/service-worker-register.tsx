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

    let refreshed = false;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "ocean-state-page-updated" || refreshed) return;
      refreshed = true;
      router.refresh();
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    if (navigator.serviceWorker.controller) onMessage({ data: { type: "ocean-state-page-updated" } } as MessageEvent);
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);

    return () => {
      window.clearInterval(ageTimer);
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [router]);

  return null;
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
