"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { formatTzsAmount } from "@/lib/dates";

export interface CollectionTrendPoint {
  date: string;
  collected: number;
}

export function CollectionTrendChart({
  data30d,
  locale,
}: {
  data30d: CollectionTrendPoint[];
  locale: "sw" | "en";
}) {
  const t = useTranslations("dashboard.home");
  const [period, setPeriod] = useState<7 | 14 | 30>(7);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const visibleData = useMemo(() => {
    const slice = data30d.slice(-period);
    return slice.length > 0 ? slice : [];
  }, [data30d, period]);

  const width = 640;
  const height = 220;
  const padLeft = 58;
  const padRight = 22;
  const padTop = 28;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = useMemo(() => {
    const rawMax = Math.max(0, ...visibleData.map((d) => d.collected));
    if (rawMax === 0) return 100000;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
    return Math.ceil((rawMax * 1.15) / magnitude) * magnitude;
  }, [visibleData]);

  const points = useMemo(() => {
    const count = visibleData.length;
    if (count === 0) return [];
    return visibleData.map((item, idx) => {
      const x =
        count === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (count - 1)) * plotW;
      const y = padTop + plotH - (item.collected / maxVal) * plotH;
      return { ...item, x, y, idx };
    });
  }, [visibleData, maxVal, plotW, plotH]);

  const linePath = useMemo(() => {
    if (points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return "";
    const baseline = padTop + plotH;
    return `${linePath} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z`;
  }, [linePath, points, plotH]);

  const selectedPoint =
    points.length > 0
      ? points[activeIndex !== null && points[activeIndex] ? activeIndex : points.length - 1]
      : null;

  function formatAxisLabel(dateStr: string): string {
    const d = new Date(`${dateStr}T12:00:00Z`);
    if (period === 7) {
      return new Intl.DateTimeFormat(locale === "sw" ? "sw-TZ" : "en-US", {
        weekday: "short",
        timeZone: "UTC",
      }).format(d);
    }
    return new Intl.DateTimeFormat(locale === "sw" ? "sw-TZ" : "en-US", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(d);
  }

  const gridSteps = [0, 0.25, 0.5, 0.75, 1];
  const totalInPeriod = visibleData.reduce((s, d) => s + d.collected, 0);

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          {period === 7 ? t("chartLast7") : t("chartTitle")}
        </h2>

        <select
          value={period}
          onChange={(e) => {
            setPeriod(Number(e.target.value) as 7 | 14 | 30);
            setActiveIndex(null);
          }}
          aria-label={t("chartPeriodAria")}
          className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0B0F19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          <option value={7}>{t("chartLast7")}</option>
          <option value={14}>{t("chartLast14")}</option>
          <option value={30}>{t("chartLast30")}</option>
        </select>
      </div>

      <p className="sr-only">
        {t("chartSummarySr", {
          days: String(period),
          total: `TZS ${formatTzsAmount(totalInPeriod)}`,
        })}
      </p>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none overflow-visible"
          role="img"
          aria-label={t("chartTitle")}
        >
          <defs>
            <linearGradient id="hesabuCollectionGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5EEAD4" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#5EEAD4" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines & Y Labels */}
          {gridSteps.map((ratio) => {
            const val = Math.round(maxVal * ratio);
            const y = padTop + plotH - ratio * plotH;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#64748B] text-[11px] font-medium"
                >
                  {formatTzsAmount(val)}
                </text>
              </g>
            );
          })}

          {/* Area Fill & Teal Line */}
          {areaPath && <path d={areaPath} fill="url(#hesabuCollectionGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}

          {/* X-axis Labels (spaced cleanly for 7/14/30 days) */}
          {points.map((pt, idx) => {
            const showLabel =
              period === 7 ||
              idx === 0 ||
              idx === points.length - 1 ||
              (period === 14 ? idx % 2 === 0 : idx % 5 === 0);

            return (
              <g key={pt.date}>
                {showLabel && (
                  <text
                    x={pt.x}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-[#64748B] text-[11px] font-medium"
                  >
                    {formatAxisLabel(pt.date)}
                  </text>
                )}
                {/* Interactive hit target */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={14}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                />
              </g>
            );
          })}

          {/* Highlighted Point + Pill Tooltip */}
          {selectedPoint && (
            <g>
              <circle
                cx={selectedPoint.x}
                cy={selectedPoint.y}
                r="5.5"
                fill="#0F766E"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <g
                transform={`translate(${Math.min(
                  width - 96,
                  Math.max(padLeft + 4, selectedPoint.x - 42)
                )}, ${Math.max(2, selectedPoint.y - 32)})`}
              >
                <rect
                  width="84"
                  height="24"
                  rx="8"
                  fill="#0F766E"
                />
                <text
                  x="42"
                  y="16"
                  textAnchor="middle"
                  className="fill-white text-[11px] font-bold"
                >
                  {formatTzsAmount(selectedPoint.collected)}
                </text>
              </g>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
