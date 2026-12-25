import { useState, type ReactNode } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import type { NodeMetrics } from "@/types/cfsm";
import { t } from "@/i18n";
import { formatCompactPercent } from "./nodeCardShared";
import { formatExpiryDate } from "@/utils/format";
import { metricTextColor } from "@/utils/metricTone";

export function BillingLine({ expiry, expire, color, price }: {
  expiry: string;
  expire: { value: string; unit: string };
  color: string;
  price: string | null;
}) {
  const date = formatExpiryDate(expiry);
  return (
    <div className="billing-line">
      <span>
        <CalendarDays size={15} aria-hidden />
        {date ? (
          <time dateTime={date} style={{ color: metricTextColor(color) }}>
            {date} {t("到期")}
            {expire.value !== t("长期") && <span className="billing-days"> · {expire.value}{expire.unit}</span>}
          </time>
        ) : t("无固定到期日")}
      </span>
      {price && <span className="billing-price">{price}</span>}
    </div>
  );
}

export function ResourceDetails({ node, children }: { node: NodeMetrics; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="server-resources" data-detail-click="off" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>
        <span className="sr-only">{t("资源与网络")}</span>
        {([["CPU", node.cpuPct], [t("内存"), node.ramPct], [t("磁盘"), node.diskPct]] as const).map(([label, pct]) => (
          <span key={label}>{label} <b data-high={pct >= 80}>{formatCompactPercent(pct)}</b></span>
        ))}
        <ChevronDown size={16} aria-hidden />
      </summary>
      {open && <div className="resource-detail">{children}</div>}
    </details>
  );
}
