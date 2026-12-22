import { jsonNoStore } from "@/lib/http/json";
import { bearerMatches } from "@/lib/push/auth";
import { sendToSubscriptions } from "@/lib/push/notify";
import { readVapidConfig } from "@/lib/push/vapid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.PUSH_SEND_SECRET)) {
    return jsonNoStore({ error: "unauthorized" }, { status: 401 });
  }

  const vapid = readVapidConfig();
  if (!vapid) return jsonNoStore({ error: "vapid missing" }, { status: 503 });

  let body: { title?: unknown; body?: unknown; url?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  try {
    const result = await sendToSubscriptions(
      {
        title: typeof body.title === "string" && body.title ? body.title : "Ocean State",
        body: typeof body.body === "string" && body.body ? body.body : "Prueba de notificaciones.",
        url: typeof body.url === "string" && body.url.startsWith("/") ? body.url : "/home?shore=north",
      },
      vapid,
    );
    return jsonNoStore(result);
  } catch {
    return jsonNoStore({ error: "push send failed" }, { status: 500 });
  }
}
