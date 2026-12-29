"use client";

import { useId, useState } from "react";
import { AlertTriangle, ChevronDown } from "lucide-react";

import {
  getAlertBarItems,
  getAlertEndLabel,
  getAlertSummaryLine,
  getFriendlyAlertLabel,
} from "@/lib/ocean/alerts";
import type { WeatherAlert } from "@/lib/ocean/types";

export function AlertBar({ alerts }: { alerts: WeatherAlert[] }) {
  const items = getAlertBarItems(alerts);
  const [open, setOpen] = useState(false);
  const panelId = useId();

  if (!items.length) return null;

  const alertCount = items.length;

  return (
    <div className="mx-auto w-full max-w-2xl px-3 pt-3 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-[1.05rem] border border-alert/30 bg-alert-wash text-alert-foreground dark:border-alert/30 dark:bg-alert-wash dark:text-alert-foreground">
        <button
          type="button"
          className="flex w-full items-center gap-2 px-3 py-2 text-left"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? `Collapse weather alerts, ${alertCount}` : `Expand weather alerts, ${alertCount}`}
          onClick={() => setOpen((current) => !current)}
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold leading-5">Weather alerts</span>
          <span className="rounded-full bg-surface/70 px-1.5 py-0.5 text-[0.68rem] font-semibold leading-none ring-1 ring-alert/20 dark:bg-surface/10 dark:ring-alert/25">
            {alertCount}
          </span>
          <ChevronDown className={`size-4 shrink-0 transition ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {open ? (
          <div id={panelId} className="border-t border-alert/20 px-3 pb-3 pt-2.5">
            <ul className="space-y-2.5">
              {items.map((alert) => {
                const summary = getAlertSummaryLine(alert.description);
                const ends = getAlertEndLabel(alert);
                const detailsUrl = alert.detailsUrl ?? alert.source.sourceUrl;
                return (
                  <li key={alert.id} className="min-w-0">
                    <p className="text-sm font-semibold leading-5">{getFriendlyAlertLabel(alert)}</p>
                    {summary ? (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-4 text-alert-foreground/90">{summary}</p>
                    ) : null}
                    {ends ? <p className="mt-0.5 text-xs leading-4 text-alert-foreground/80">{ends}</p> : null}
                    {detailsUrl ? (
                      <a
                        href={detailsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex text-xs font-semibold underline underline-offset-2"
                      >
                        Full details
                      </a>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}
