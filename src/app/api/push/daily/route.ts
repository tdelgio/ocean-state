import { getNdbcObservations } from "@/lib/ocean/ndbc";
import { bearerMatches } from "@/lib/push/auth";
import { sendToSubscriptions } from "@/lib/push/notify";
import { buildDailyNote, type BuoyId, type BuoyReading } from "@/lib/push/summary";
import { listSubscriptions } from "@/lib/push/store";
import { readVapidConfig } from "@/lib/push/vapid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUOYS: BuoyId[] = ["51205", "51213", "51001"];

export async function GET(request: Request) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const readings = await Promise.all(BUOYS.map(readBuoy));
  const note = buildDailyNote(readings);
  if (!note.send) {
    return Response.json({ sent: false, reason: "no observed data", note });
  }

  const subscriptions = await listSubscriptions();
  if (!subscriptions.length) {
    return Response.json({ sent: 0, failed: 0, removed: 0, note });
  }

  const vapid = readVapidConfig();
  if (!vapid) return Response.json({ error: "vapid missing", note }, { status: 503 });

  const result = await sendToSubscriptions(
    { title: note.title, body: note.body, url: note.url, slots: note.slots },
    vapid,
    Promise.resolve(subscriptions),
  );
  return Response.json({ ...result, note });
}

async function readBuoy(id: BuoyId): Promise<BuoyReading> {
  try {
    const observation = await getNdbcObservations(id);
    const windLive = observation.wind.source.status === "live";
    const swellLive = observation.swell.source.status === "live";
    return {
      id,
      windKt: windLive ? observation.wind.speedKt : null,
      gustKt: windLive ? observation.wind.gustKt : null,
      windDeg: windLive ? observation.wind.directionDeg : null,
      windCardinal: windLive ? observation.wind.directionCardinal : null,
      swellM: swellLive && observation.swell.heightFt !== null ? Math.round(observation.swell.heightFt * 0.3048 * 10) / 10 : null,
      swellPeriodS: swellLive ? observation.swell.dominantPeriodSec : null,
      swellDeg: swellLive ? observation.swell.directionDeg : null,
      swellCardinal: swellLive ? observation.swell.directionCardinal : null,
    };
  } catch {
    return emptyReading(id);
  }
}

function emptyReading(id: BuoyId): BuoyReading {
  return {
    id,
    windKt: null,
    gustKt: null,
    windDeg: null,
    windCardinal: null,
    swellM: null,
    swellPeriodS: null,
    swellDeg: null,
    swellCardinal: null,
  };
}
