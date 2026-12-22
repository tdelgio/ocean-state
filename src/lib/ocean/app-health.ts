import { buildDataHealthReport, type DataHealthReport } from "./data-health";
import type { OceanConditionSnapshot } from "./types";

export type AppHealthStatus = "ok" | "degraded" | "unavailable";

export type AppHealthReport = {
  status: AppHealthStatus;
  timestamp: string;
  generatedAt: string;
  dataHealth: DataHealthReport;
};

export function appStatusFromDataHealth(overall: DataHealthReport["overall"]): AppHealthStatus {
  if (overall === "healthy") return "ok";
  if (overall === "delayed") return "degraded";
  return "unavailable";
}

export function buildAppHealthReport(snapshot: OceanConditionSnapshot, timestamp = new Date().toISOString()): AppHealthReport {
  const dataHealth = buildDataHealthReport(snapshot.sources, snapshot.generatedAt);
  return {
    status: appStatusFromDataHealth(dataHealth.overall),
    timestamp,
    generatedAt: snapshot.generatedAt,
    dataHealth,
  };
}
