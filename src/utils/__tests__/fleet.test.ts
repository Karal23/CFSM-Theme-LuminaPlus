import { describe, expect, it } from "vitest";
import { EMPTY_CARRIER_PING } from "@/types/cfsm";
import { summarizeFleet } from "../fleet";
import { metricTextColor } from "../metricTone";
import { DEFAULT_PING_LATENCY_COLORS, DEFAULT_PING_LOSS_COLORS } from "../themeSettings";

const server = {
  uuid: "a",
  name: "A",
  traffic_limit_type: "max",
  traffic_limit: 100,
  expired_at: "2028-01-23",
};
const sample = {
  online: true,
  updatedAt: 123,
  trafficUpMonthly: 60,
  trafficDownMonthly: 45,
  ping: { ...EMPTY_CARRIER_PING, ct: 0, lossCt: 0, node_1: 30, lossNode1: 12.5 },
};

describe("summarizeFleet", () => {
  it("counts zero latency as reachable, skips disabled probes, and identifies partial loss", () => {
    const summary = summarizeFleet([server], { a: sample });
    expect(summary).toMatchObject({ online: 1, tested: 2, reachable: 2, updatedAt: 123 });
    expect(summary.issues).toEqual([{ kind: "loss", key: "node_1", loss: 12.5, server }]);
  });

  it("classifies both timeouts and 100% loss as unreachable", () => {
    const snapshot = { ...sample, ping: { ...sample.ping, ct: -1, lossCt: null, lossNode1: 100 } };
    const summary = summarizeFleet([server], { a: snapshot });
    expect(summary).toMatchObject({ online: 1, tested: 2, reachable: 0 });
    expect(summary.issues.map(i => i.kind)).toEqual(["timeout", "timeout"]);
  });

  it("ignores stale probes on offline nodes, pending samples and excluded servers", () => {
    const summary = summarizeFleet([server, { ...server, uuid: "b" }, { ...server, uuid: "c" }], {
      a: { ...sample, online: false },
      b: { ...sample, online: null, updatedAt: 0 },
      hidden: { ...sample, updatedAt: 999 },
    });
    expect(summary).toMatchObject({ online: 0, tested: 0, reachable: 0, updatedAt: 123 });
    expect(summary.issues).toEqual([{ kind: "offline", server }]);
  });

  it("ranks the billed usage, preserves percentages above 100% and skips unlimited quotas", () => {
    const sum = { ...server, uuid: "b", traffic_limit_type: "sum" };
    const unlimited = { ...server, uuid: "c", traffic_limit: 0 };
    expect(summarizeFleet([server], { a: sample }).highest).toEqual({ server, fraction: 0.6, used: 60 });
    const summary = summarizeFleet([server, sum, unlimited], { a: sample, b: sample, c: sample });
    expect(summary.highest).toEqual({ server: sum, fraction: 1.05, used: 105 });
    expect(summarizeFleet([unlimited], { c: sample }).highest).toBeUndefined();
  });

  it("surfaces the earliest expiry without waiting for metrics and skips open-ended plans", () => {
    const earliest = { ...server, uuid: "b", expired_at: "2028-01-16" };
    const summary = summarizeFleet([server, earliest, { ...server, uuid: "c", expired_at: "0" }], {});
    expect(summary.expiry).toEqual({ server: earliest, time: Date.UTC(2028, 0, 16) });
    expect(summary.highest).toBeUndefined();
    expect(summarizeFleet([], {}).expiry).toBeUndefined();
  });
});

it("uses adaptive text colors for the stock chart palette and keeps custom shades", () => {
  expect(metricTextColor(DEFAULT_PING_LATENCY_COLORS.critical)).toBe("var(--critical)");
  expect(metricTextColor(DEFAULT_PING_LOSS_COLORS.low)).toBe("var(--caution)");
  expect(metricTextColor("#ef4444")).toBe("var(--critical)");
  expect(metricTextColor("#a03770")).toBe("#a03770");
});
