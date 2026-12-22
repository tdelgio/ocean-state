import { jsonNoStore } from "@/lib/http/json";
import { getOceanConditionSnapshot } from "@/lib/ocean";
import { buildAppHealthReport } from "@/lib/ocean/app-health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    const snapshot = await getOceanConditionSnapshot();
    return jsonNoStore(buildAppHealthReport(snapshot, timestamp));
  } catch {
    return jsonNoStore(
      {
        status: "unavailable",
        timestamp,
        error: "health check failed",
      },
      { status: 503 },
    );
  }
}
