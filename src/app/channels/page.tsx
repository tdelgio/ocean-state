import { ChannelsV8 } from "@/components/ocean/channels-v8";
import { normalizeChannel } from "@/components/ocean/activity-forecast";
import { getOceanIntelligence } from "@/lib/ocean";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{ channel?: string | string[] }>;
}) {
  const { snapshot } = await getOceanIntelligence();
  const params = await searchParams;
  const selectedChannel = normalizeChannel(params.channel);

  return <ChannelsV8 snapshot={snapshot} channel={selectedChannel} />;
}
