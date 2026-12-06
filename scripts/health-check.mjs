/**
 * Daily availability check for observed sources.
 * Prints one markdown table row and always exits 0.
 *
 *   node scripts/health-check.mjs
 *   node scripts/health-check.mjs --append
 *
 * PROD_URL overrides the default production site. The default is the
 * GitHub repository homepage, https://ocean-state.vercel.app.
 */

import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PRODUCTION_URL = process.env.PROD_URL || "https://ocean-state.vercel.app";
const BUOYS = ["51205", "51213", "51001"];
const TIDE_STATION = "1615680";
const FRESH_MS = 3 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15000;
const SITE_TIMEOUT_MS = 15000;
const SITE_RETRY_PAUSE_MS = 2000;
const LOG_PATH = fileURLToPath(new URL("../docs/health-log.md", import.meta.url));

const headers = {
  accept: "text/plain,application/json,*/*",
  "user-agent": "OceanState-health-check/0.1 (feedback@oceanstate.live)",
};

function hstParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Pacific/Honolulu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    label: `${values.year}-${values.month}-${values.day}`,
    compact: `${values.year}${values.month}${values.day}`,
  };
}

function cell(value) {
  return String(value).replace(/\|/g, "/").replace(/\s+/g, " ").trim();
}

function formatHours(ms) {
  const hours = Math.max(0, ms / (60 * 60 * 1000));
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function failureReason(error) {
  if (error && error.name === "TimeoutError") return "timeout";
  if (error instanceof Error && error.message) return error.message.slice(0, 80);
  return "request failed";
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers,
    redirect: "follow",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await response.text();
  return { response, text };
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function formatSeconds(ms) {
  const seconds = Math.max(0, ms / 1000);
  const rounded = Math.round(seconds * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function isRetryableSiteError(error) {
  if (!error) return false;
  if (error.name === "TimeoutError" || error.name === "AbortError") return true;
  if (error.name === "TypeError") return true;
  const code = error.cause && error.cause.code;
  return (
    code === "ECONNRESET" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "UND_ERR_CONNECT_TIMEOUT" ||
    code === "UND_ERR_HEADERS_TIMEOUT" ||
    code === "UND_ERR_BODY_TIMEOUT" ||
    code === "UND_ERR_SOCKET"
  );
}

async function probeSite(url) {
  const started = Date.now();
  const response = await fetch(url, {
    headers,
    redirect: "follow",
    signal: AbortSignal.timeout(SITE_TIMEOUT_MS),
  });
  await response.arrayBuffer();
  return { status: response.status, elapsedMs: Date.now() - started };
}

async function checkSite(url) {
  if (!url) return "skipped";
  let retried = false;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const { status, elapsedMs } = await probeSite(url);
      if (status === 200) {
        const latency = `${formatSeconds(elapsedMs)}s`;
        return retried ? `OK (${latency}, retry)` : `OK (${latency})`;
      }
      if (attempt === 1 && status >= 500 && status <= 599) {
        retried = true;
        await delay(SITE_RETRY_PAUSE_MS);
        continue;
      }
      return `FAIL (HTTP ${status})`;
    } catch (error) {
      if (attempt === 1 && isRetryableSiteError(error)) {
        retried = true;
        await delay(SITE_RETRY_PAUSE_MS);
        continue;
      }
      return `FAIL (${failureReason(error)})`;
    }
  }
  return "FAIL (request failed)";
}

function newestObservationMs(text) {
  const line = text
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find((entry) => entry && !entry.startsWith("#"));
  if (!line) return null;
  const [year, month, day, hour, minute] = line.split(/\s+/);
  if (!year || !month || !day || hour === undefined || minute === undefined) return null;
  const stamp = Date.parse(
    `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T${hour.padStart(2, "0")}:${minute.padStart(2, "0")}:00Z`,
  );
  return Number.isFinite(stamp) ? stamp : null;
}

async function checkBuoy(stationId) {
  const url = `https://www.ndbc.noaa.gov/data/realtime2/${stationId}.txt`;
  try {
    const { response, text } = await fetchText(url);
    if (response.status !== 200) return `FAIL (HTTP ${response.status})`;
    const observedAt = newestObservationMs(text);
    if (observedAt === null) return "FAIL (unparseable)";
    const age = formatHours(Date.now() - observedAt);
    return Date.now() - observedAt < FRESH_MS ? `OK (${age}h)` : `stale (${age}h)`;
  } catch (error) {
    return `FAIL (${failureReason(error)})`;
  }
}

async function checkTides() {
  const today = hstParts().compact;
  const params = new URLSearchParams({
    product: "predictions",
    application: "downwind_ai",
    datum: "MLLW",
    station: TIDE_STATION,
    time_zone: "lst",
    units: "english",
    format: "json",
    interval: "hilo",
    begin_date: today,
    end_date: today,
  });
  const url = `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${params}`;
  try {
    const { response, text } = await fetchText(url);
    if (response.status !== 200) return `FAIL (HTTP ${response.status})`;
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      return "FAIL (unparseable)";
    }
    if (payload?.error?.message) return `FAIL (${cell(payload.error.message)})`;
    const predictions = Array.isArray(payload?.predictions) ? payload.predictions : [];
    return predictions.length > 0 ? "OK" : "FAIL (empty)";
  } catch (error) {
    return `FAIL (${failureReason(error)})`;
  }
}

async function main() {
  const [site, ...buoys] = await Promise.all([checkSite(PRODUCTION_URL), ...BUOYS.map(checkBuoy)]);
  const tides = await checkTides();
  const date = `${hstParts().label} (HST)`;
  const row = `| ${[date, site, ...buoys, tides].map(cell).join(" | ")} |`;
  console.log(row);
  if (process.argv.includes("--append")) {
    appendFileSync(LOG_PATH, `${row}\n`);
  }
}

main().catch((error) => {
  console.error(failureReason(error));
  process.exit(0);
});
