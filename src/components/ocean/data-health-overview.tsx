import { Activity, CheckCircle2, Clock3, ExternalLink, FlaskConical, Radio, TriangleAlert } from "lucide-react";

import type { DataHealthCategory, DataHealthReport, DataHealthSource, DataHealthState } from "@/lib/ocean/data-health";

const stateConfig: Record<DataHealthState, { label: string; dot: string; badge: string }> = {
  healthy: {
    label: "Online",
    dot: "bg-live dark:bg-live",
    badge: "border-live/15 bg-live/15 text-live dark:border-live/15 dark:bg-live/20 dark:text-live",
  },
  delayed: {
    label: "Delayed",
    dot: "bg-forecast",
    badge: "border-forecast/15 bg-forecast/15 text-forecast dark:border-forecast/15 dark:bg-forecast/20 dark:text-forecast",
  },
  unavailable: {
    label: "Unavailable",
    dot: "bg-danger dark:bg-danger",
    badge: "border-danger/15 bg-danger/15 text-danger dark:border-danger/15 dark:bg-danger/20 dark:text-danger",
  },
  sample: {
    label: "Sample",
    dot: "bg-muted-foreground",
    badge: "border-muted-foreground/15 bg-muted-foreground/15 text-muted-foreground dark:border-surface/10 dark:bg-surface/6 dark:text-muted-foreground",
  },
};

const categoryLabels: Record<DataHealthCategory, string> = {
  observation: "Observations",
  forecast: "Forecasts",
  model: "Models",
  other: "Supporting services",
};

export function DataHealthOverview({ report, generatedAt }: { report: DataHealthReport; generatedAt: string }) {
  const overall = getOverallCopy(report.overall);
  const categories = (["observation", "forecast", "model", "other"] as const)
    .map((category) => ({ category, sources: report.sources.filter((source) => source.category === category) }))
    .filter((group) => group.sources.length > 0);

  return (
    <div className="space-y-4">
      <section className="ocean-card overflow-hidden rounded-[1.5rem] border p-5 shadow-card sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-primary dark:text-primary">System status</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-[-0.02em] text-foreground dark:text-foreground">Data Health</h1>
            <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
              Freshness and availability for the public sources behind Ocean State.
            </p>
          </div>
          <span className={`mt-1 grid size-11 shrink-0 place-items-center rounded-full ${overall.iconBackground}`}>
            <overall.Icon className={`size-5 ${overall.iconColor}`} />
          </span>
        </div>

        <div className={`mt-5 rounded-2xl border px-4 py-3 ${overall.panel}`}>
          <div className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${overall.dot}`} />
            <p className="text-sm font-semibold">{overall.title}</p>
          </div>
          <p className="mt-1.5 text-xs leading-5 opacity-75">{overall.description}</p>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <SummaryMetric label="Online" value={report.counts.healthy} tone="healthy" />
          <SummaryMetric label="Delayed" value={report.counts.delayed} tone="delayed" />
          <SummaryMetric label="Unavailable" value={report.counts.unavailable} tone="unavailable" />
          <SummaryMetric label="Sample" value={report.counts.sample} tone="sample" />
        </dl>
        <p className="mt-3 text-[0.62rem] font-medium text-muted-foreground dark:text-muted-foreground">
          Snapshot generated {formatTimestamp(generatedAt)} HST
        </p>
      </section>

      {categories.map(({ category, sources }) => (
        <section key={category} className="ocean-card overflow-hidden rounded-[1.35rem] border shadow-card">
          <div className="flex items-center gap-2 border-b border-primary/10 px-4 py-3 dark:border-surface/8">
            <CategoryIcon category={category} />
            <h2 className="text-[0.68rem] font-semibold uppercase tracking-[0.13em] text-muted-foreground dark:text-muted-foreground">
              {categoryLabels[category]}
            </h2>
          </div>
          <div className="divide-y divide-primary/8 dark:divide-surface/8">
            {sources.map((source) => <SourceRow key={source.id} source={source} />)}
          </div>
        </section>
      ))}

      <p className="px-1 text-xs leading-5 text-muted-foreground dark:text-muted-foreground">
        A source can be online but delayed. Ocean State evaluates the observation time, not only whether a request succeeded.
      </p>
    </div>
  );
}

function SummaryMetric({ label, value, tone }: { label: string; value: number; tone: DataHealthState }) {
  const config = stateConfig[tone];
  return (
    <div className="rounded-xl border border-primary/9 bg-surface/45 px-3 py-2.5 dark:border-surface/8 dark:bg-surface/[0.025]">
      <dt className="flex items-center gap-1.5 text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground dark:text-muted-foreground">
        <span className={`size-1.5 rounded-full ${config.dot}`} />
        {label}
      </dt>
      <dd className="weather-data mt-1.5 text-2xl leading-none text-foreground dark:text-foreground">{value}</dd>
    </div>
  );
}

function SourceRow({ source }: { source: DataHealthSource }) {
  const config = stateConfig[source.state];
  const content = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`size-1.5 shrink-0 rounded-full ${config.dot}`} />
          <h3 className="truncate text-sm font-semibold text-foreground dark:text-foreground">{source.name}</h3>
        </div>
        <p className="mt-1 pl-3.5 text-[0.65rem] leading-4 text-muted-foreground dark:text-muted-foreground">
          {source.stationId ? `${source.stationId} · ` : ""}{source.detail}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className={`rounded-full border px-2 py-1 text-[0.56rem] font-semibold uppercase tracking-[0.07em] ${config.badge}`}>
          {config.label}
        </span>
        <span className="min-w-14 text-right text-[0.62rem] font-medium text-muted-foreground dark:text-muted-foreground">
          {formatAge(source.ageMinutes)}
        </span>
        {source.sourceUrl ? <ExternalLink className="size-3.5 text-primary dark:text-primary" /> : null}
      </div>
    </>
  );

  const className = "flex items-center justify-between gap-3 px-4 py-3.5";
  return source.sourceUrl ? (
    <a href={source.sourceUrl} target="_blank" rel="noreferrer" className={`${className} transition-colors hover:bg-secondary/65 dark:hover:bg-surface/[0.035]`}>
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}

function CategoryIcon({ category }: { category: DataHealthCategory }) {
  const Icon = category === "observation" ? Radio : category === "model" ? Activity : category === "forecast" ? Clock3 : FlaskConical;
  return <Icon className="size-4 text-primary dark:text-primary" />;
}

function getOverallCopy(state: DataHealthReport["overall"]) {
  if (state === "healthy") return {
    title: "All reporting sources are current",
    description: "Every tracked source is within its expected update window.",
    Icon: CheckCircle2,
    dot: "bg-live",
    iconBackground: "bg-live/15 dark:bg-live/20",
    iconColor: "text-live dark:text-live",
    panel: "border-live/12 bg-live/15 text-live dark:border-live/12 dark:bg-live/20 dark:text-live",
  };
  if (state === "delayed") return {
    title: "Some sources are delayed",
    description: "Use the latest values with context and check their observation time.",
    Icon: Clock3,
    dot: "bg-forecast",
    iconBackground: "bg-forecast/15 dark:bg-forecast/20",
    iconColor: "text-forecast dark:text-forecast",
    panel: "border-forecast/12 bg-forecast/15 text-forecast dark:border-forecast/12 dark:bg-forecast/20 dark:text-forecast",
  };
  return {
    title: "Some sources are unavailable",
    description: "Ocean State will avoid presenting missing sources as current observations.",
    Icon: TriangleAlert,
    dot: "bg-danger",
    iconBackground: "bg-danger/15 dark:bg-danger/20",
    iconColor: "text-danger dark:text-danger",
    panel: "border-danger/12 bg-danger/15 text-danger dark:border-danger/12 dark:bg-danger/20 dark:text-danger",
  };
}

function formatAge(minutes: number | null) {
  if (minutes === null) return "No time";
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)}h ago`;
  return `${Math.round(minutes / (24 * 60))}d ago`;
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Pacific/Honolulu",
  }).format(new Date(value));
}
