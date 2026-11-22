import { HomeRedesign, type HomeShore } from "@/components/ocean/home-redesign";
import { LiveDataRefresh } from "@/components/ocean/live-data-refresh";
import { getOceanIntelligence } from "@/lib/ocean";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const shores = ["north", "south", "west", "east"] as const;

export default async function HomeModePage({
  searchParams,
}: {
  searchParams: Promise<{ shore?: string | string[] }>;
}) {
  const params = await searchParams;
  if (!params.shore) {
    redirect("/home?shore=north");
  }

  const requested = Array.isArray(params.shore) ? params.shore[0] : params.shore;
  const shore: HomeShore = shores.includes(requested as HomeShore) ? (requested as HomeShore) : "north";
  const { snapshot } = await getOceanIntelligence();

  return (
    <>
      <LiveDataRefresh />
      <HomeRedesign snapshot={snapshot} shore={shore} />
    </>
  );
}
