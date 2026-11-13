
"use client";

import { memo, useMemo, useSyncExternalStore } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

import {
  buildCountAxis,
  sanitizeTrendData,
  summarizeTrends,
  type HealthTrendPoint,
} from "@/lib/health-records-utils";

// Re-exported so existing imports remain compatible.
export type { HealthTrendPoint };

interface HealthTrendsChartProps {
  data?: readonly HealthTrendPoint[];
}

/**
 * Module-level default.
 * Prevents a new array reference from being created on every render.
 */
const NO_DATA: readonly HealthTrendPoint[] = [];

/* ============================================================
   CHART CONFIGURATION
   ============================================================ */

const chartConfig: ChartConfig = {
  // Retained existing configuration entries.
  heartRate: {
    label: "Heart rate",
    color: "hsl(var(--chart-1))",
  },

  sleep: {
    label: "Sleep",
    color: "hsl(var(--chart-2))",
  },

  // Actual series rendered by this component.
  records: {
    label: "Health records",
    color: "hsl(var(--chart-1))",
  },
};

/* ============================================================
   REDUCED MOTION
   The line animation is disabled when requested by the OS.
   ============================================================ */

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }

  const query = window.matchMedia(REDUCED_MOTION_QUERY);

  query.addEventListener("change", onChange);

  return () => query.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
      ? window.matchMedia(REDUCED_MOTION_QUERY).matches
      : false
  );
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
}

/* ============================================================
   COMPONENT
   The parent card already supplies the title and description.
   This component renders the chart and its accessible alternative.
   ============================================================ */

function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function HealthTrendsChart({ data = NO_DATA }: HealthTrendsChartProps) {
  const points = useMemo(
    () => sanitizeTrendData(data),
    [data]
  );

  const summary = useMemo(
    () => summarizeTrends(points),
    [points]
  );

  const yAxis = useMemo(
    () =>
      buildCountAxis(
        Math.max(0, ...points.map((point) => point.records))
      ),
    [points]
  );

  const reducedMotion = usePrefersReducedMotion();

  /*
   * A zero-record six-month window is also empty.
   * A flat line at zero can look like a broken chart.
   */
  const hasData = points.length > 0 && summary.total > 0;

  return (
    <figure
      className="w-full"
      aria-label={
        `Monthly health-record counts${
          hasData
            ? `, from ${summary.first} to ${summary.last}`
            : ""
        }`
      }
    >
      {/* ======================================================
          CHART CONTAINER
          Empty state and accessible table are handled here.
          ====================================================== */}

      <ChartContainer
        config={chartConfig}
        className="h-[300px] w-full"
        aria-label="Monthly health-record counts"
        isEmpty={!hasData}
        emptyFallback={
          <div
            role="status"
            className="flex h-[300px] min-h-[200px] items-center justify-center rounded-lg border border-dashed border-border"
          >
            <div className="px-4 text-center">
              <p className="font-medium">
                No health records yet
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                Your monthly record counts will appear here once you add records.
              </p>
            </div>
          </div>
        }
        accessibleData={
          hasData
            ? {
                caption:
                  "Monthly health-record counts",

                columns: [
                  {
                    key: "month",
                    label: "Month",
                  },
                  {
                    key: "records",
                    label: "Health records (count)",
                  },
                ],

                rows: points.map((point) => ({
                  month: point.month,
                  records: point.records,
                })),
              }
            : undefined
        }
      >
        {/* ==================================================
            EXISTING RECHARTS VISUALIZATION
            Axes, grid, tooltip and line are preserved.
            ================================================== */}

        <LineChart
          accessibilityLayer
          data={points}
          margin={{
            top: 12,
            right: 12,
            left: 0,
            bottom: 8,
          }}
        >
          <CartesianGrid vertical={false} />

          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />

          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={32}
            // Explicit, evenly spaced whole-number ticks.
            // Avoids Recharts automatically padding small maximum values.
            domain={[0, yAxis.max]}
            ticks={yAxis.ticks}
          />

          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent indicator="line" />
            }
          />

          <Line
            dataKey="records"
            type="monotone"
            stroke="var(--color-records)"
            strokeWidth={2}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
            isAnimationActive={!reducedMotion}
          />
        </LineChart>
      </ChartContainer>

      {/* ======================================================
          CHART SUMMARY
          Show only when actual health-record data exists.
          ====================================================== */}

      {hasData && (
        <figcaption className="mt-3 text-sm text-muted-foreground">
          {plural(summary.total, "record")} from{" "}
          {summary.first} to {summary.last}.
          {summary.peak
            ? ` Busiest month: ${summary.peak.month} (${summary.peak.records}).`
            : ""}
        </figcaption>
      )}
    </figure>
  );
}

export default memo(HealthTrendsChart);
