import { jsonNoStore } from "@/lib/http/json";
import { parsePushSubscription } from "@/lib/push/subscription";
import { saveSubscription } from "@/lib/push/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "invalid json" }, { status: 400 });
  }

  const subscription = parsePushSubscription(body);
  if (!subscription) return jsonNoStore({ error: "invalid subscription" }, { status: 400 });

  try {
    await saveSubscription(subscription);
  } catch {
    return jsonNoStore({ error: "subscription store failed" }, { status: 500 });
  }

  return jsonNoStore({ ok: true });
}
