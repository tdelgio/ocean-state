import { jsonNoStore } from "@/lib/http/json";
import { getMauiTodayWaveDetails } from "@/lib/ocean/marine";
import { getNwsForecastWindows } from "@/lib/ocean/nws";
import { getNoaaMauiTodayAmSurf } from "@/lib/ocean/surf";
import type { GeoPoint } from "@/lib/ocean/types";
import { bearerMatches } from "@/lib/push/auth";
import { sendToSubscriptions } from "@/lib/push/notify";
import {
  buildShoreForecastNote,
  reachableWaveComponents,
  summarizeDaytimeWind,
  type ShoreForecastInput,
  type ShoreId,
} from "@/lib/push/summary";
import { listSubscriptions } from "@/lib/push/store";
import { readVapidConfig } from "@/lib/push/vapid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SHORE_POINTS: Record<ShoreId, GeoPoint> = {
  north: { latitude: 20.941, longitude: -156.284 },
  south: { latitude: 20.756, longitude: -156.457 },
  west: { latitude: 20.872, longitude: -156.678 },
  east: { latitude: 20.759, longitude: -155.988 },
};

const SHORE_ORDER: ShoreId[] = ["north", "south", "west", "east"];

export async function GET(request: Request) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return jsonNoStore({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const note = buildShoreForecastNote(await gatherShoreForecasts());
    if (!note.send) {
      return jsonNoStore({ sent: false, reason: "no shore data", note });
    }

    const subscriptions = await listSubscriptions();
    if (!subscriptions.length) {
      return jsonNoStore({ sent: 0, failed: 0, removed: 0, note });
    }

    const vapid = readVapidConfig();
    if (!vapid) return jsonNoStore({ error: "vapid missing", note }, { status: 503 });

    const result = await sendToSubscriptions(
      { title: note.title, body: note.body, url: note.url, shores: note.shores },
      vapid,
      Promise.resolve(subscriptions),
    );
    return jsonNoStore({ ...result, note });
  } catch {
    return jsonNoStore({ error: "daily push failed" }, { status: 500 });
  }
}

async function gatherShoreForecasts(): Promise<ShoreForecastInput[]> {
  const [surf, waves, winds] = await Promise.all([
    getNoaaMauiTodayAmSurf(),
    getMauiTodayWaveDetails(),
    Promise.all(SHORE_ORDER.map(async (shore) => [shore, await getNwsForecastWindows(SHORE_POINTS[shore])] as const)),
  ]);
  const windByShore = new Map(winds);

  return SHORE_ORDER.map((shore) => {
    const wind = summarizeDaytimeWind(windByShore.get(shore) ?? []);
    const components = shore === "north" || shore === "east" ? waves.PHZ117 : waves.PHZ118;
    const reachableWaves = reachableWaveComponents(components, shore);
    return {
      shore,
      surfRangeFt: surf[shore],
      swellCardinal: reachableWaves[0]?.directionCardinal ?? null,
      swellPeriodS: reachableWaves[0]?.periodSec ?? null,
      waves: reachableWaves,
      windCardinal: wind.windCardinal,
      windMinKt: wind.windMinKt,
      windMaxKt: wind.windMaxKt,
    };
  });
}
