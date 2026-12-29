import type { WeatherAlert } from "@/lib/ocean/types";

const HONOLULU_OFFICE_URL = "https://www.weather.gov/hfo/";

export function getAlertBarItems(alerts: WeatherAlert[]) {
  const seen = new Set<string>();
  return alerts
    .filter((alert) => !/\blocal statement\b/i.test(alert.event))
    .filter((alert) => {
      if (seen.has(alert.id)) return false;
      seen.add(alert.id);
      return true;
    })
    .sort(compareAlertSeverity);
}

export function getFriendlyAlertLabel(alert: Pick<WeatherAlert, "event" | "headline">) {
  const text = `${alert.event} ${alert.headline}`.toLowerCase();
  if (text.includes("hydrologic outlook")) return "Heavy rain / flooding outlook";
  if (text.includes("small craft")) return "Small Craft Advisory";
  if (text.includes("high surf")) return "High Surf Advisory";
  if (text.includes("tropical storm warning")) return "Tropical Storm Warning";
  if (text.includes("tropical storm watch")) return "Tropical Storm Watch";
  if (text.includes("hurricane warning")) return "Hurricane Warning";
  if (text.includes("hurricane watch")) return "Hurricane Watch";
  return alert.event || alert.headline;
}

export function getAlertSummaryLine(description: string) {
  const text = description.replace(/\r/g, "").trim();
  if (!text) return null;

  const what = text.match(/\*\s*WHAT\.\.\.([\s\S]*?)(?=\n\s*\*\s*(?:WHERE|WHEN|IMPACTS|ADDITIONAL DETAILS)\.\.\.|$)/i);
  if (what?.[1]) return collapseAlertText(what[1]);

  const paragraphs = text
    .split(/\n\s*\n/)
    .map(collapseAlertText)
    .filter(Boolean)
    .filter((paragraph) => !/^\*/.test(paragraph));

  return paragraphs[0] ?? collapseAlertText(text);
}

export function getAlertEndLabel(alert: Pick<WeatherAlert, "endsAt" | "description">) {
  if (alert.endsAt) {
    const formatted = formatHonoluluEnd(alert.endsAt);
    if (formatted) return formatted;
  }

  const when = alert.description.replace(/\r/g, "").match(/\*\s*WHEN\.\.\.([\s\S]*?)(?=\n\s*\*\s*(?:IMPACTS|ADDITIONAL DETAILS)\.\.\.|$)/i);
  return when?.[1] ? collapseAlertText(when[1]) : null;
}

export function getNwsAlertDetailsUrl(awipsIdentifier?: string | null) {
  const awips = awipsIdentifier?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{6}$/.test(awips)) return HONOLULU_OFFICE_URL;
  const product = awips.slice(0, 3);
  const office = awips.slice(3);
  return `https://forecast.weather.gov/product.php?site=${office}&product=${product}&issuedby=${office}`;
}

function compareAlertSeverity(left: WeatherAlert, right: WeatherAlert) {
  return getAlertSeverityRank(left) - getAlertSeverityRank(right);
}

function getAlertSeverityRank(alert: WeatherAlert) {
  const severityOrder: Record<string, number> = {
    extreme: 0,
    severe: 1,
    moderate: 2,
    minor: 3,
    unknown: 4,
  };
  const event = alert.event.toLowerCase();
  const kind = event.includes("warning") ? 0 : event.includes("watch") ? 1 : event.includes("advisory") ? 2 : event.includes("statement") ? 3 : 4;
  return (severityOrder[alert.severity.toLowerCase()] ?? 4) * 10 + kind;
}

function collapseAlertText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function formatHonoluluEnd(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Pacific/Honolulu",
  }).format(date);
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "Pacific/Honolulu",
  }).format(date);
  return `Until ${time} ${weekday}`;
}
