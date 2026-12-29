import type { TideCurvePoint, TideEvent } from "@/lib/ocean/types";

export interface TideChartWindow {
  startMs: number;
  endMs: number;
}

export interface TideChartLabel {
  type: "high" | "low";
  time: string;
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  anchor: "start" | "middle" | "end";
}

export interface TideChartModel {
  width: number;
  height: number;
  path: string;
  areaPath: string;
  labels: TideChartLabel[];
  now: { x: number; y: number; labelX: number; labelY: number; anchor: "start" | "end" } | null;
  summary: string;
}

const WIDTH = 322;
const HEIGHT = 188;
const PAD_X = 10;
const PLOT_TOP = 46;
const PLOT_BOTTOM = 124;

export function getTideChartWindow(nowMs: number, events: TideEvent[]): TideChartWindow | null {
  const timed = events
    .map((event) => ({ ...event, ms: Date.parse(event.time) }))
    .filter((event) => Number.isFinite(event.ms))
    .sort((a, b) => a.ms - b.ms);
  const nextHigh = timed.find((event) => event.type === "high" && event.ms >= nowMs);
  const nextLow = timed.find((event) => event.type === "low" && event.ms >= nowMs);
  if (!nextHigh || !nextLow) return null;

  const previous = [...timed].reverse().find((event) => event.ms < nowMs);
  const laterNext = Math.max(nextHigh.ms, nextLow.ms);
  const following = timed.find((event) => event.ms > laterNext);
  const startMs = Math.min(previous ? previous.ms - 45 * 60 * 1000 : nowMs - 2 * 60 * 60 * 1000, nowMs - 60 * 60 * 1000);
  const endMs = (following?.ms ?? laterNext) + 45 * 60 * 1000;
  if (endMs <= startMs) return null;
  return { startMs, endMs };
}

export function buildTideChartModel({
  nowMs,
  events,
  curve,
  formatTime,
}: {
  nowMs: number;
  events: TideEvent[];
  curve: TideCurvePoint[];
  formatTime: (value: string) => string;
}): TideChartModel | null {
  const window = getTideChartWindow(nowMs, events);
  const sourceCurve = curve.length >= 2
    ? curve
    : densifyHighLowCurve(events);
  if (!window || sourceCurve.length < 2) return null;

  const points = sourceCurve
    .map((point) => ({ ...point, ms: Date.parse(point.time) }))
    .filter((point) => Number.isFinite(point.ms) && point.ms >= window.startMs && point.ms <= window.endMs)
    .sort((a, b) => a.ms - b.ms);
  if (points.length < 2) return null;

  const heights = points.map((point) => point.heightFt);
  const minHeight = Math.min(...heights);
  const maxHeight = Math.max(...heights);
  const span = Math.max(0.2, maxHeight - minHeight);

  const xFor = (ms: number) => PAD_X + ((ms - window.startMs) / (window.endMs - window.startMs)) * (WIDTH - PAD_X * 2);
  const yFor = (heightFt: number) => PLOT_BOTTOM - ((heightFt - minHeight) / span) * (PLOT_BOTTOM - PLOT_TOP);

  const plotted = points.map((point) => ({ x: xFor(point.ms), y: yFor(point.heightFt), ms: point.ms, heightFt: point.heightFt }));
  const path = plotted.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");
  const areaPath = `${path} L ${plotted.at(-1)!.x.toFixed(2)} ${HEIGHT} L ${plotted[0].x.toFixed(2)} ${HEIGHT} Z`;

  const labels = events
    .map((event) => ({ ...event, ms: Date.parse(event.time) }))
    .filter((event) => Number.isFinite(event.ms) && event.ms >= window.startMs && event.ms <= window.endMs)
    .map((event) => {
      const nearest = nearestPoint(plotted, event.ms);
      const x = xFor(event.ms);
      const y = nearest?.y ?? yFor(event.heightFt);
      const kind = event.type === "high" ? "High" : "Low";
      const timeLabel = formatTime(event.time);
      const text = `${kind} ${timeLabel}`;
      const width = Math.max(kind.length, timeLabel.length) * 6.6;
      const labelX = clamp(x, PAD_X + width / 2, WIDTH - PAD_X - width / 2);
      return {
        type: event.type,
        time: event.time,
        x,
        y,
        labelX,
        labelY: event.type === "high" ? 14 : HEIGHT - 22,
        anchor: "middle" as const,
        text,
      };
    });

  const separated = separateLabels(labels);
  const nowPoint = pointAt(plotted, nowMs);
  const now = nowPoint
    ? {
        x: nowPoint.x,
        y: nowPoint.y,
        labelX: nowPoint.x > WIDTH * 0.62 ? nowPoint.x - 10 : nowPoint.x + 10,
        labelY: nowPoint.y - 10,
        anchor: (nowPoint.x > WIDTH * 0.62 ? "end" : "start") as "start" | "end",
      }
    : null;

  const nextHigh = events.find((event) => event.type === "high" && Date.parse(event.time) >= nowMs);
  const nextLow = events.find((event) => event.type === "low" && Date.parse(event.time) >= nowMs);
  const summary = [
    nextHigh ? `Next high ${formatTime(nextHigh.time)}` : null,
    nextLow ? `Next low ${formatTime(nextLow.time)}` : null,
  ].filter(Boolean).join(". ");

  return {
    width: WIDTH,
    height: HEIGHT,
    path,
    areaPath,
    labels: separated,
    now,
    summary,
  };
}

function nearestPoint(points: Array<{ x: number; y: number; ms: number }>, ms: number) {
  return points.reduce<(typeof points)[number] | null>((best, point) => {
    if (!best) return point;
    return Math.abs(point.ms - ms) < Math.abs(best.ms - ms) ? point : best;
  }, null);
}

function pointAt(points: Array<{ x: number; y: number; ms: number; heightFt: number }>, ms: number) {
  if (ms <= points[0].ms) return points[0];
  if (ms >= points.at(-1)!.ms) return points.at(-1)!;
  const nextIndex = points.findIndex((point) => point.ms >= ms);
  const next = points[nextIndex];
  const previous = points[nextIndex - 1];
  const span = next.ms - previous.ms || 1;
  const ratio = (ms - previous.ms) / span;
  return {
    x: previous.x + (next.x - previous.x) * ratio,
    y: previous.y + (next.y - previous.y) * ratio,
    ms,
    heightFt: previous.heightFt + (next.heightFt - previous.heightFt) * ratio,
  };
}

function separateLabels(labels: Array<TideChartLabel & { text: string }>) {
  const sorted = [...labels].sort((a, b) => a.labelX - b.labelX);
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    const previousWidth = stackedLabelWidth(previous);
    const currentWidth = stackedLabelWidth(current);
    const previousRight = previous.anchor === "end" ? previous.labelX : previous.anchor === "start" ? previous.labelX + previousWidth : previous.labelX + previousWidth / 2;
    const currentLeft = current.anchor === "start" ? current.labelX : current.anchor === "end" ? current.labelX - currentWidth : current.labelX - currentWidth / 2;
    if (currentLeft < previousRight + 6) {
      current.labelX = Math.min(WIDTH - PAD_X - (current.anchor === "middle" ? currentWidth / 2 : 0), previousRight + 8 + (current.anchor === "middle" ? currentWidth / 2 : current.anchor === "start" ? 0 : currentWidth));
      current.anchor = current.labelX > WIDTH - PAD_X - 4 ? "end" : current.anchor;
    }
  }
  return sorted;
}

function stackedLabelWidth(label: TideChartLabel & { text: string }) {
  const [kind, ...timeParts] = label.text.split(" ");
  return Math.max(kind.length, timeParts.join(" ").length) * 6.6;
}

function densifyHighLowCurve(events: TideEvent[]): TideCurvePoint[] {
  const timed = events
    .map((event) => ({ ...event, ms: Date.parse(event.time) }))
    .filter((event) => Number.isFinite(event.ms))
    .sort((a, b) => a.ms - b.ms);
  if (timed.length < 2) return [];

  const points: TideCurvePoint[] = [];
  for (let index = 0; index < timed.length - 1; index += 1) {
    const start = timed[index];
    const end = timed[index + 1];
    const steps = 16;
    for (let step = 0; step < steps; step += 1) {
      const ratio = step / steps;
      const eased = (1 - Math.cos(Math.PI * ratio)) / 2;
      points.push({
        time: new Date(start.ms + (end.ms - start.ms) * ratio).toISOString(),
        heightFt: start.heightFt + (end.heightFt - start.heightFt) * eased,
      });
    }
  }
  const last = timed.at(-1)!;
  points.push({ time: last.time, heightFt: last.heightFt });
  return points;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
