import { memo, useState } from "react";
import { clsx } from "clsx";
import { useMetricColorsVersion } from "@/hooks/useMetricColors";
import { usePreferences } from "@/hooks/usePreferences";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { CARRIER_LOSS_KEYS, type HomepagePingDisplayLine, type CarrierPingSnapshot } from "@/types/cfsm";
import { CARRIER_TASK_BY_ID } from "@/services/cfsm/mappers";
import { useLatencyWindowMs } from "@/hooks/usePublicConfig";
import { useNodeMetrics } from "@/hooks/useNode";
import {
  computeLatencyBaseline,
  metricTextColor,
  resolveLatencyValueColor,
  resolveLossValueColor,
} from "@/utils/metricTone";
import { HealthBucketTooltip } from "./HealthBucketTooltip";
import { LatencyBars } from "./LatencyBars";
import { PingSparklineChart } from "./PingSparkline";
import { PingLineSwitcher } from "./PingLineSwitcher";
import { QualityBars } from "./QualityBars";
import { t, useLang } from "@/i18n";

type MultiPingStatusDensity = "large" | "compact";
type MultiPingMetric = "latency" | "loss";

const MultiPingMetricRow = memo(function MultiPingMetricRow({
  uuid,
  slot,
  line,
  metric,
  density,
  redrawKey,
}: {
  uuid: string;
  slot: number;
  line: HomepagePingDisplayLine;
  metric: MultiPingMetric;
  density: MultiPingStatusDensity;
  redrawKey: string;
}) {
  useLang();
  const themeSettings = useThemeSettings();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const latencyBaselineMs = computeLatencyBaseline(
    line.buckets.map((bucket) => bucket.value),
  );
  const latencyColor = resolveLatencyValueColor(
    line.lastValue,
    themeSettings.pingLatencyThresholds,
    themeSettings.pingLatencyColors,
    latencyBaselineMs,
    {
      colorMode: themeSettings.pingLatencyColorMode,
      smartCeilingMs: themeSettings.pingLatencySmartCeiling,
    },
  );
  const lossColor = resolveLossValueColor(
    line.loss,
    themeSettings.pingLossThresholds,
    themeSettings.pingLossColors,
  );
  const isLoading = line.loadState === "pending";
  const isError = line.loadState === "error";
  const staleError = isError && (line.lastValue != null || line.loss != null);
  const latencyLabel =
    isLoading && line.lastValue == null
      ? t("加载中")
      : isError && line.lastValue == null
        ? t("加载失败")
        : line.lastValue == null
          ? t("无样本")
          : `${Math.round(line.lastValue)}ms`;
  const lossLabel =
    isLoading && line.loss == null
      ? t("加载中")
      : isError && line.loss == null
        ? t("加载失败")
        : line.loss == null
          ? "—"
          : `${line.loss.toFixed(1)}%`;
  const hoveredBucket =
    hoveredIndex == null ? null : (line.buckets[hoveredIndex] ?? null);
  const chartHeight = density === "compact" ? 9 : 11;
  const value = metric === "latency" ? line.lastValue : line.loss;
  const valueColor = metric === "latency" ? latencyColor : lossColor;
  const unit = metric === "latency" ? "ms" : "%";
  const waiting = isLoading && value == null;
  const displayValue =
    waiting
      ? "..."
      : isError && value == null
        ? "!"
        : value == null
          ? "—"
          : metric === "latency"
            ? Math.round(value)
            : value.toFixed(1);
  return (
    <div
      className="multi-ping-metric-row"
      data-load-state={line.loadState ?? "ready"}
      title={`${t("{name} · 延迟 {latency} · 丢包 {loss}", { name: line.taskName, latency: latencyLabel, loss: lossLabel })}${
        staleError ? t(" · 刷新失败，显示上次数据") : ""
      }`}
    >
      <div
        className={clsx(
          "multi-ping-metric-head",
          metric === "loss" && "is-value-only",
        )}
      >
        {metric === "latency" && (
          <PingLineSwitcher uuid={uuid} slot={slot} taskName={line.taskName} />
        )}
        <strong
          className="multi-ping-value tabular"
          style={{
            color: value == null ? "var(--text-tertiary)" : valueColor,
          }}
        >
          {displayValue}
          {value != null && <small>{unit}</small>}
        </strong>
      </div>
      <span className="multi-ping-buckets" title="">
        {metric === "latency" ? (
          <LatencyBars
            buckets={line.buckets}
            redrawKey={redrawKey}
            height={chartHeight}
            onHoverIndex={setHoveredIndex}
          />
        ) : (
          <QualityBars
            buckets={line.buckets}
            redrawKey={redrawKey}
            height={chartHeight}
            onHoverIndex={setHoveredIndex}
          />
        )}
        <HealthBucketTooltip
          bucket={hoveredBucket}
          kind={metric}
          color={valueColor}
          index={hoveredIndex}
          count={line.buckets.length}
        />
      </span>
    </div>
  );
});

/** The trend uses window samples. Both numbers come from the same latest report. */
const MultiPingLineRow = memo(function MultiPingLineRow({
  uuid,
  slot,
  line,
  density,
  live,
}: {
  uuid: string;
  slot: number;
  line: HomepagePingDisplayLine;
  density: MultiPingStatusDensity | "condensed";
  live?: CarrierPingSnapshot;
}) {
  useLang();
  const settings = useThemeSettings();
  const key = CARRIER_TASK_BY_ID.get(line.taskId)?.key;
  const latency = key && live ? live[key] : null;
  const loss = key && live ? live[CARRIER_LOSS_KEYS[key]] : null;
  const timeout = latency != null && (latency < 0 || loss === 100);
  const latencyText = latency == null ? "—" : timeout ? t("超时") : String(Math.round(latency));
  const lossText = loss == null ? "—" : `${Number(loss.toFixed(1))}%`;
  const latencyColor = timeout ? "var(--status-error)" : resolveLatencyValueColor(
    latency,
    settings.pingLatencyThresholds,
    settings.pingLatencyColors,
    computeLatencyBaseline(line.buckets.map(bucket => bucket.value)),
    { colorMode: settings.pingLatencyColorMode, smartCeilingMs: settings.pingLatencySmartCeiling },
  );
  const lossColor = resolveLossValueColor(loss, settings.pingLossThresholds, settings.pingLossColors);
  const windowLabel = line.loss == null ? "" : t("平均丢包 {loss}", { loss: `${line.loss.toFixed(1)}%` });
  const label = t("{name} · 延迟 {latency} · 丢包 {loss}", {
    name: line.taskName,
    latency: timeout || latency == null ? latencyText : `${latencyText} ms`,
    loss: lossText,
  });

  if (density === "condensed") {
    return (
      <span className="probe-reading" title={label}>
        <span>{line.taskName}</span>
        <strong style={{ color: metricTextColor(latencyColor) }}>
          {latencyText}{latency != null && !timeout && <small> ms</small>}
        </strong>
        <span style={{ color: loss ? metricTextColor(lossColor) : "var(--text-secondary)" }}>
          <span className="sr-only">{t("当前丢包")}</span>{lossText}
        </span>
      </span>
    );
  }

  return (
    <div className="multi-ping-line-row" data-load-state={line.loadState ?? "ready"}
      title={[label, windowLabel].filter(Boolean).join(" · ")}>
      <PingLineSwitcher uuid={uuid} slot={slot} taskName={line.taskName} />
      <PingSparklineChart
        className="multi-ping-line-chart"
        buckets={line.buckets}
        value={latency}
        height={density === "compact" ? 21 : 26}
      />
      <strong className="multi-ping-line-value tabular" data-timeout={timeout}
        style={{ color: latency == null ? "var(--text-secondary)" : metricTextColor(latencyColor) }}>
        {latencyText}
        {latency != null && !timeout && <small>ms</small>}
      </strong>
      <span className="multi-ping-line-loss tabular">
        <span className="sr-only">{t("当前丢包")}</span>
        <strong style={{ color: loss ? metricTextColor(lossColor) : "var(--text-secondary)" }}>{lossText}</strong>
      </span>
      <span className="sr-only">{windowLabel}</span>
    </div>
  );
});

// Mini cards and linked table rows share the same readings without nested buttons.
export function ProbeReadings({ uuid, lines, live }: {
  uuid: string;
  lines: HomepagePingDisplayLine[];
  live?: CarrierPingSnapshot;
}) {
  return (
    <span className="probe-readings tabular">
      {lines.map((line, slot) => (
        <MultiPingLineRow key={slot} uuid={uuid} slot={slot} density="condensed" line={line} live={live} />
      ))}
    </span>
  );
}

const MultiPingMetricColumn = memo(function MultiPingMetricColumn({
  uuid,
  lines,
  metric,
  density,
  redrawKey,
}: {
  uuid: string;
  lines: HomepagePingDisplayLine[];
  metric: MultiPingMetric;
  density: MultiPingStatusDensity;
  redrawKey: string;
}) {
  useLang();
  return (
    <div
      className="multi-ping-metric-column"
      aria-label={metric === "latency" ? t("延迟") : t("丢包")}
    >
      {lines.map((line, slot) => (
        // 按行号当 key，不按线路 id：访客在这一行换了线路（PingLineSwitcher）后还是同一行、
        // 同一颗按钮，焦点能回到它身上；按线路 id 会让整行卸载重建。
        <MultiPingMetricRow
          key={slot}
          uuid={uuid}
          slot={slot}
          line={line}
          metric={metric}
          density={density}
          redrawKey={redrawKey}
        />
      ))}
    </div>
  );
});

export const MultiPingStatus = memo(function MultiPingStatus({
  uuid,
  lines,
  density,
  className,
}: {
  uuid: string;
  lines: HomepagePingDisplayLine[];
  density: MultiPingStatusDensity;
  className?: string;
}) {
  useLang();
  const { resolvedAppearance } = usePreferences();
  const colorsVersion = useMetricColorsVersion();
  const themeSettings = useThemeSettings();
  const redrawKey = `${resolvedAppearance}:${colorsVersion}`;
  const windowMs = useLatencyWindowMs();
  const metrics = useNodeMetrics(uuid, themeSettings.homepagePingStyle === "line");

  if (themeSettings.homepagePingStyle === "line") {
    return (
      <div
        className={clsx("multi-ping-status", "is-line", `is-${density}`, className)}
        data-detail-click="off"
        role="group"
        aria-label={t("各线路延迟与丢包")}
      >
        <div className="route-head" aria-hidden>
          <span>{t("探测目标")}</span>
          <span>
            {windowMs ? (
              <>
                <span className="route-window-long">{t("近 {n} 小时", { n: windowMs / 3600000 })}</span>
                <span className="route-window-short">{windowMs / 3600000} h</span>
              </>
            ) : t("趋势")}
          </span>
          <span>{t("延迟")}</span>
          <span>{t("丢包")}</span>
        </div>
        {lines.map((line, slot) => (
          // 与点阵模式一样按行号当 key，换线路后还是同一行（见 MultiPingMetricColumn）。
          <MultiPingLineRow key={slot} uuid={uuid} slot={slot} line={line} density={density}
            live={metrics?.online ? metrics.ping : undefined} />
        ))}
      </div>
    );
  }

  return (
    <div
      className={clsx("multi-ping-status", `is-${density}`, className)}
      data-detail-click="off"
      role="group"
      aria-label={t("各线路延迟与丢包")}
    >
      <div className="multi-ping-columns">
        <MultiPingMetricColumn
          uuid={uuid}
          lines={lines}
          metric="latency"
          density={density}
          redrawKey={redrawKey}
        />
        <MultiPingMetricColumn
          uuid={uuid}
          lines={lines}
          metric="loss"
          density={density}
          redrawKey={redrawKey}
        />
      </div>
    </div>
  );
});
