import { CARRIER_KEYS, CARRIER_LOSS_KEYS, type CarrierKey, type NodeInfo, type NodeMetrics } from "@/types/cfsm";
import { resolveExpireTimestamp } from "./format";
import { resolveTrafficUsage } from "./traffic";

type Server = Pick<NodeInfo, "uuid" | "name" | "expired_at" | "traffic_limit" | "traffic_limit_type">;
type Sample = Pick<NodeMetrics, "online" | "updatedAt" | "trafficUpMonthly" | "trafficDownMonthly" | "ping">;

export type FleetIssue =
  | { server: Server; kind: "offline" }
  | { server: Server; kind: "timeout" | "loss"; key: CarrierKey; loss: number };

// Dashboard counts come from the latest report. Never count a disabled probe or
// the last known probe on an offline server as a successful live connection.
export function summarizeFleet(
  servers: Server[],
  samples: Readonly<Record<string, Sample>>,
) {
  let online = 0;
  let updatedAt = 0;
  let reachable = 0;
  let tested = 0;
  let expiry: { server: Server; time: number } | undefined;
  let highest: { server: Server; fraction: number; used: number } | undefined;
  const issues: FleetIssue[] = [];

  for (const server of servers) {
    const time = resolveExpireTimestamp(server.expired_at);
    if (time !== null && (!expiry || time < expiry.time)) expiry = { server, time };
    const sample = samples[server.uuid];
    if (!sample) continue;
    updatedAt = Math.max(updatedAt, sample.updatedAt);
    if (sample.updatedAt > 0 && server.traffic_limit > 0) {
      const { used, limit } = resolveTrafficUsage(
        server.traffic_limit_type,
        sample.trafficUpMonthly,
        sample.trafficDownMonthly,
        server.traffic_limit,
      );
      const fraction = used / limit;
      if (!highest || highest.fraction < fraction) highest = { server, fraction, used };
    }

    if (sample.online === false) {
      issues.push({ server, kind: "offline" });
      continue;
    }
    if (!sample.online) continue;
    online++;
    for (const key of CARRIER_KEYS) {
      const latency = sample.ping[key];
      if (latency == null) continue;
      tested++;
      const lost = sample.ping[CARRIER_LOSS_KEYS[key]];
      if (latency < 0 || lost === 100) {
        issues.push({ server, kind: "timeout", key, loss: 100 });
      } else {
        reachable++;
        if (lost != null && lost > 0) issues.push({ server, kind: "loss", key, loss: lost });
      }
    }
  }
  return { online, tested, reachable, updatedAt, highest, expiry, issues };
}
