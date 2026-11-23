import { HarborsV8 } from "@/components/ocean/harbors-v8";
import { normalizeHarbor } from "@/components/ocean/activity-forecast";
import { getOceanIntelligence } from "@/lib/ocean";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HarborsPage({
  searchParams,
}: {
  searchParams: Promise<{ harbor?: string | string[] }>;
}) {
  const { snapshot } = await getOceanIntelligence();
  const params = await searchParams;
  const selectedHarbor = normalizeHarbor(params.harbor);

  return <HarborsV8 snapshot={snapshot} harbor={selectedHarbor} />;
}
