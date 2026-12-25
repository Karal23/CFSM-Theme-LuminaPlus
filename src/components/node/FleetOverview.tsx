import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, CircleAlert, Clock3, Wallet, WifiOff } from "lucide-react";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useHourlyClock } from "@/hooks/useClock";
import { useNodeStoreStatus, useShowThreeNetDetails } from "@/hooks/useNode";
import { t, useLang } from "@/i18n";
import { getFleetMetricsSnapshot, subscribeHomeNodeSummaries } from "@/services/wsStore";
import type { NodeInfo } from "@/types/cfsm";
import { useCarrierNames } from "@/hooks/usePublicConfig";
import { summarizeFleet, type FleetIssue } from "@/utils/fleet";
import { formatBytes, getExpireDaysRemaining } from "@/utils/format";
import { nodeDetailPath } from "./useNodeDetailClick";

function Ring({ radius, value, total, tone }: {
  radius: number; value: number; total: number; tone: string;
}) {
  const length = Math.PI * 2 * radius;
  const segment = length / Math.max(1, total);
  const color = `url(#fleet-${tone})`;
  // Each segment represents one server or probe. Use a continuous arc when
  // there isn't room to draw a gap between individual segments.
  return (
    <g transform="rotate(-90 44 44)" fill="none" strokeWidth="9">
      <circle cx="44" cy="44" r={radius} stroke="var(--progress-bg)" />
      {total > 0 && value > 0 && (segment >= 9 && total > 1
        ? Array.from({ length: value }, (_, index) => (
          <circle key={index} cx="44" cy="44" r={radius} stroke={color}
            strokeDasharray={`${segment - 2.5} ${length}`}
            strokeDashoffset={-index * segment - 1.25} />
        ))
        : <circle cx="44" cy="44" r={radius} stroke={color}
            strokeDasharray={`${length * value / total} ${length}`} />)}
    </g>
  );
}

function FleetLink({ to, children }: { to?: string; children: ReactNode }) {
  return to
    ? <Link className="fleet-item" to={to}>{children}<ChevronRight className="fleet-disclosure" size={17} aria-hidden /></Link>
    : <div className="fleet-item">{children}</div>;
}

function IssueLink({ issue }: { issue: FleetIssue }) {
  const { server, kind } = issue;
  const names = useCarrierNames(server.uuid);
  return (
    <Link
      to={nodeDetailPath(server.uuid)}
      state={issue.kind === "offline" ? undefined : { probe: issue.key }}
      className="fleet-issue"
      data-offline={kind !== "loss"}
    >
      {kind === "offline" ? <WifiOff size={17} aria-hidden /> : <CircleAlert size={17} aria-hidden />}
      <b>{server.name}{kind !== "offline" && <> → {t(names[issue.key])}</>}</b>
      <span>{kind === "offline" ? t("离线") : kind === "timeout" ? t("超时") :
        t("丢包 {loss}", { loss: `${Number(issue.loss.toFixed(1))}%` })}</span>
      <ChevronRight className="fleet-disclosure" size={16} aria-hidden />
    </Link>
  );
}

export function FleetOverview({ servers, showAssets, children }: {
  servers: NodeInfo[]; showAssets: boolean; children: ReactNode;
}) {
  const lang = useLang();
  const now = useHourlyClock();
  const { renewalReminderDays } = useThemeSettings();
  const [expanded, setExpanded] = useState(false);
  const samples = useSyncExternalStore(subscribeHomeNodeSummaries, getFleetMetricsSnapshot);
  const { failureStreak } = useNodeStoreStatus();
  const showProbes = useShowThreeNetDetails();
  const summary = useMemo(() => summarizeFleet(servers, samples), [servers, samples]);
  const { online, reachable, tested, updatedAt, highest, expiry, issues } = summary;
  const days = expiry ? getExpireDaysRemaining(expiry.time, now) : null;
  const locale = lang === "zh" ? "zh-CN" : "en-US";
  const date = expiry ? new Date(expiry.time) : null;
  const time = new Date(updatedAt);
  const cached = failureStreak >= 2;
  const hasProbes = showProbes && tested > 0;
  const visibleIssues = showProbes ? issues : issues.filter(i => i.kind === "offline");

  return (
    <section className="fleet-overview" aria-label={t("首页总览")}>
      <div className="fleet-heading">
        <h1>{t("概览")}</h1>
        {updatedAt > 0 && (
          <time dateTime={time.toISOString()} title={time.toLocaleString(locale)}>
            <Clock3 size={14} aria-hidden />
            {t("更新于 {time}", { time: time.toLocaleTimeString(locale, { hour12: false }) })}
          </time>
        )}
        <div className="fleet-actions">
          {showAssets && <Link to="/assets"><Wallet size={16} aria-hidden />{t("资产")}</Link>}
          <button type="button" aria-expanded={expanded} aria-controls="fleet-resources" onClick={() => setExpanded(!expanded)}>
            {expanded ? t("收起指标") : t("更多指标")}<ChevronDown size={16} aria-hidden />
          </button>
        </div>
      </div>
      {servers.length > 0 && (
        <div className="fleet-panel">
          <div className="fleet-readings">
            <div className="fleet-item fleet-signal">
              <svg viewBox="0 0 88 88" aria-hidden>
                <defs>
                  <linearGradient id="fleet-nodes" x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="var(--ring-green)" /><stop offset="1" stopColor="var(--ring-mint)" />
                  </linearGradient>
                  <linearGradient id="fleet-probes" x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="var(--ring-blue)" /><stop offset="1" stopColor="var(--ring-cyan)" />
                  </linearGradient>
                </defs>
                <Ring radius={38} value={online} total={servers.length} tone="nodes" />
                {hasProbes && <Ring radius={26} value={reachable} total={tested} tone="probes" />}
              </svg>
              <div className="fleet-counts">
                <div>
                  <span>{t("节点在线")}</span>
                  <strong>{online}<small> / {servers.length}</small></strong>
                </div>
                {hasProbes && (
                  <div>
                    <span>{t("线路可达")}</span>
                    <strong>{reachable}<small> / {tested}</small></strong>
                  </div>
                )}
              </div>
            </div>
            <FleetLink to={highest && nodeDetailPath(highest.server.uuid)}>
              <div className="fleet-quota">
                <span>{t("最高流量使用率")}</span>
                {highest ? (
                  <>
                    <div className="fleet-figure" data-warn={highest.fraction >= 0.8} data-critical={highest.fraction >= 0.9}>
                      <strong>{(highest.fraction * 100).toFixed(1)}<small>%</small></strong>
                      <span>{highest.server.name}</span>
                    </div>
                    <div className="fleet-track" aria-hidden>
                      <div style={{ width: `${Math.min(1, highest.fraction) * 100}%` }} />
                    </div>
                    <span className="sr-only">{formatBytes(highest.used)} / {formatBytes(highest.server.traffic_limit)}</span>
                  </>
                ) : <strong>{servers.every(s => s.traffic_limit <= 0) ? t("不限量") : "—"}</strong>}
              </div>
            </FleetLink>
            <FleetLink to={expiry && (showAssets ? "/assets?sort=expiry" : nodeDetailPath(expiry.server.uuid))}>
              {date && (
                <div className="fleet-calendar" aria-hidden>
                  <span>{date.toLocaleString(locale, { month: "short", timeZone: "UTC" })}</span>
                  <b>{date.getUTCDate()}</b>
                </div>
              )}
              <div className="fleet-expiry" data-critical={days != null && days <= 3} data-warn={days != null && (days < 0 || (renewalReminderDays > 0 && days <= renewalReminderDays))}>
                <span>{t("最近到期")}</span>
                <strong>{days === null ? "—" : days < 0 ? t("已过期") : days === 0 ? t("今日") :
                  <>{days}<small> {t("天")}</small></>}</strong>
                {expiry && <span>{expiry.server.name}</span>}
              </div>
            </FleetLink>
          </div>
          {cached && <div role="status" className="fleet-issue"><WifiOff size={16} aria-hidden />{t("实时状态同步异常，当前展示的是最近缓存")}</div>}
          {!cached && visibleIssues.length > 0 && (
            <div className="fleet-issues">
              {visibleIssues.map(issue => (
                <IssueLink key={issue.server.uuid + (issue.kind === "offline" ? "-offline" : "-" + issue.key)} issue={issue} />
              ))}
            </div>
          )}
        </div>
      )}
      <div id="fleet-resources" hidden={!expanded}>{expanded && children}</div>
    </section>
  );
}
