import { parsePushSubscription } from "@/lib/push/subscription";
import { saveSubscription } from "@/lib/push/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }

  const subscription = parsePushSubscription(body);
  if (!subscription) return Response.json({ error: "invalid subscription" }, { status: 400 });

  await saveSubscription(subscription);
  return Response.json({ ok: true });
}
