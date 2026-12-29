import { buildTideChartModel } from "@/lib/ocean/tide-chart";
import type { TideObservation } from "@/lib/ocean/types";

export function TideChart({
  tide,
  formatTime,
}: {
  tide: TideObservation;
  formatTime: (value: string) => string;
}) {
  const model = buildTideChartModel({
    nowMs: Date.parse(tide.source.fetchedAt),
    events: tide.predictions,
    curve: tide.curve ?? [],
    formatTime,
  });
  if (!model) return null;

  return (
    <figure className="mt-4">
      <svg
        viewBox={`0 0 ${model.width} ${model.height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={model.summary || "Tide curve"}
      >
        <path d={model.areaPath} className="fill-primary/15" />
        <path d={model.path} className="fill-none stroke-primary" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {model.labels.map((label) => (
          <g key={`${label.type}-${label.time}`}>
            <circle cx={label.x} cy={label.y} r="3.5" className="fill-primary" />
            <text
              x={label.labelX}
              y={label.labelY}
              textAnchor="middle"
              className="fill-foreground text-[13px] font-bold"
            >
              <tspan x={label.labelX} dy="0">{label.type === "high" ? "High" : "Low"}</tspan>
              <tspan x={label.labelX} dy="14">{formatTime(label.time)}</tspan>
            </text>
          </g>
        ))}
        {model.now ? (
          <g>
            <circle cx={model.now.x} cy={model.now.y} r="5" className="fill-foreground stroke-card" strokeWidth="2" />
            <text
              x={model.now.labelX}
              y={model.now.labelY}
              textAnchor={model.now.anchor}
              className="fill-foreground text-[13px] font-bold"
            >
              Now
            </text>
          </g>
        ) : null}
      </svg>
      <figcaption className="sr-only">{model.summary}</figcaption>
    </figure>
  );
}
