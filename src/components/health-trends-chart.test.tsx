
// @vitest-environment jsdom

/**
 * Health Trends Chart Tests
 *
 * Renders the REAL Recharts library.
 *
 * Only the shared shadcn ChartContainer is mocked because its
 * ResponsiveContainer requires ResizeObserver, which jsdom does not provide.
 *
 * The mock implements the ChartContainer contract used by HealthTrendsChart:
 * - isEmpty / emptyFallback
 * - accessibleData
 * - aria-label
 *
 * This preserves real SVG rendering while testing the new chart features.
 */

import type { ReactElement, ReactNode } from "react";

import {
  cleanup,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

/* ============================================================
   CHART CONTAINER MOCK
   ============================================================ */

type AccessibleColumn = {
  key: string;
  label: string;
};

type AccessibleData = {
  caption?: string;
  columns: AccessibleColumn[];
  rows: Record<string, ReactNode>[];
};

type MockChartContainerProps = {
  children: ReactElement;
  className?: string;
  config?: unknown;
  minHeight?: number;
  nonce?: string;
  isEmpty?: boolean;
  emptyFallback?: ReactNode;
  accessibleData?: AccessibleData;
  "aria-label"?: string;
};

vi.mock("@/components/ui/chart", async () => {
  const React = await import("react");
  const { Tooltip } = await import("recharts");

  function MockChartContainer({
    children,
    className,
    isEmpty,
    emptyFallback,
    accessibleData,
    "aria-label": ariaLabel,
    config: _config,
    minHeight: _minHeight,
    nonce: _nonce,
  }: MockChartContainerProps) {
    // Match the production ChartContainer empty-state behavior.
    if (isEmpty) {
      return React.createElement(
        React.Fragment,
        null,
        emptyFallback ?? null
      );
    }

    // Render the actual accessible data alternative.
    const accessibleTable = accessibleData
      ? React.createElement(
          "div",
          { className: "sr-only" },
          React.createElement(
            "table",
            null,

            React.createElement(
              "caption",
              null,
              accessibleData.caption ??
                ariaLabel ??
                "Chart data"
            ),

            React.createElement(
              "thead",
              null,
              React.createElement(
                "tr",
                null,
                ...accessibleData.columns.map((column) =>
                  React.createElement(
                    "th",
                    {
                      key: column.key,
                      scope: "col",
                    },
                    column.label
                  )
                )
              )
            ),

            React.createElement(
              "tbody",
              null,
              ...accessibleData.rows.map((row, rowIndex) =>
                React.createElement(
                  "tr",
                  { key: rowIndex },
                  ...accessibleData.columns.map((column) =>
                    React.createElement(
                      "td",
                      { key: column.key },
                      row[column.key] ?? "—"
                    )
                  )
                )
              )
            )
          )
        )
      : null;

    // Preserve real Recharts SVG rendering with fixed dimensions.
    const chart = React.cloneElement(
      children as ReactElement<Record<string, unknown>>,
      {
        width: 600,
        height: 300,
      }
    );

    return React.createElement(
      "div",
      {
        className,
        "aria-label": ariaLabel,
      },
      accessibleTable,
      chart
    );
  }

  return {
    ChartContainer: MockChartContainer,
    ChartTooltip: Tooltip,
    ChartTooltipContent: () => null,
  };
});

import HealthTrendsChart from "./health-trends-chart";

/* ============================================================
   CLEANUP
   ============================================================ */

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/* ============================================================
   TEST DATA
   ============================================================ */

const DATA = [
  { month: "May", records: 0 },
  { month: "Jun", records: 1 },
  { month: "Jul", records: 0 },
  { month: "Aug", records: 0 },
  { month: "Sep", records: 1 },
  { month: "Oct", records: 2 },
];

const ZEROS = DATA.map((point) => ({
  ...point,
  records: 0,
}));

/* ============================================================
   REDUCED MOTION MOCK
   ============================================================ */

/** Pretend the operating system's reduced-motion setting is on or off. */
function setReducedMotion(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) => ({
      matches,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })
  );
}

/* ============================================================
   RECHARTS DOM HELPERS
   ============================================================ */

const linePath = (container: HTMLElement) =>
  container.querySelector("path.recharts-line-curve");

/**
 * Recharts 2 draws axis labels inside the axis group.
 * Recharts 3 can draw them in a separate tick-label layer.
 * Support both versions.
 */
const tickTexts = (
  container: HTMLElement,
  axis: "xAxis" | "yAxis"
) =>
  [
    ...container.querySelectorAll(
      `.recharts-${axis} .recharts-cartesian-axis-tick-value, .recharts-${axis}-tick-labels .recharts-cartesian-axis-tick-value`
    ),
  ].map((node) => node.textContent);

/* ============================================================
   REAL CHART RENDERING
   ============================================================ */

describe("chart rendering", () => {
  it("draws a real line with every month on the X axis", () => {
    setReducedMotion(false);

    const { container } = render(
      <HealthTrendsChart data={DATA} />
    );

    expect(container.querySelector("svg")).not.toBeNull();

    expect(linePath(container)).not.toBeNull();

    expect(tickTexts(container, "xAxis")).toEqual([
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
    ]);
  });

  it.each([
    [[0, 1, 0, 0, 1, 1], ["0", "1", "2"]],
    [[0, 0, 0, 0, 0, 5], ["0", "1", "2", "3", "4", "5"]],
    [[0, 3, 0, 0, 0, 7], ["0", "2", "4", "6", "8"]],
    [[0, 12, 0, 0, 0, 3], ["0", "5", "10", "15"]],
  ])(
    "Y axis for %j shows clean, evenly spaced whole numbers %j",
    (counts, expected) => {
      setReducedMotion(false);

      const data = (counts as number[]).map(
        (records, index) => ({
          month: "ABCDEF"[index],
          records,
        })
      );

      const { container } = render(
        <HealthTrendsChart data={data} />
      );

      expect(tickTexts(container, "yAxis")).toEqual(expected);
    }
  );

  it("renders exactly one line with the configured records stroke", () => {
    setReducedMotion(false);

    const { container } = render(
      <HealthTrendsChart data={DATA} />
    );

    expect(
      container.querySelectorAll("path.recharts-line-curve")
    ).toHaveLength(1);

    expect(linePath(container)?.getAttribute("stroke")).toBe(
      "var(--color-records)"
    );
  });

  it("does not modify or duplicate the supplied monthly data", () => {
    const originalData = DATA.map((point) => ({ ...point }));

    render(<HealthTrendsChart data={DATA} />);

    expect(DATA).toEqual(originalData);
  });
});

/* ============================================================
   MOTION
   ============================================================ */

describe("reduced motion", () => {
  it("animates the line when reduced motion is not requested", () => {
    setReducedMotion(false);

    const { container } = render(
      <HealthTrendsChart data={DATA} />
    );

    expect(
      linePath(container)?.getAttribute("stroke-dasharray")
    ).toBe("0px 0px");
  });

  it("does not animate when the operating system requests reduced motion", () => {
    setReducedMotion(true);

    const { container } = render(
      <HealthTrendsChart data={DATA} />
    );

    expect(linePath(container)).not.toBeNull();

    expect(
      linePath(container)?.getAttribute("stroke-dasharray")
    ).toBeNull();
  });

  it("still renders when matchMedia is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);

    expect(() =>
      render(<HealthTrendsChart data={DATA} />)
    ).not.toThrow();
  });
});

/* ============================================================
   EMPTY STATES
   ============================================================ */

describe("empty states", () => {
  it.each([
    ["no data prop", undefined],
    ["an empty array", []],
    [
      "six months of zeros",
      ZEROS,
    ],
    [
      "only malformed points",
      [null, 5, { month: "" }, { records: 3 }],
    ],
    [
      "not an array",
      "nope",
    ],
  ])(
    "shows the empty state for %s instead of a flat zero line",
    (_label, data) => {
      const { container } = render(
        <HealthTrendsChart data={data as never} />
      );

      expect(
        screen.getByText("No health records yet")
      ).toBeTruthy();

      expect(
        screen.getByRole("status")
      ).toBeTruthy();

      expect(container.querySelector("svg")).toBeNull();

      // The updated component retains its figure wrapper
      // even when the chart itself is empty.
      expect(container.querySelector("figure")).not.toBeNull();

      // No misleading data table should be exposed for empty data.
      expect(screen.queryByRole("table")).toBeNull();
    }
  );

  it("does not claim a trend when there is no recorded activity", () => {
    const { container } = render(
      <HealthTrendsChart data={ZEROS} />
    );

    expect(container.textContent).not.toMatch(
      /over time|trend/i
    );
  });

  it("does not show the empty state when actual records exist", () => {
    render(<HealthTrendsChart data={DATA} />);

    expect(
      screen.queryByText("No health records yet")
    ).toBeNull();
  });
});

/* ============================================================
   ACCESSIBILITY AND DATA TABLE
   ============================================================ */

describe("accessibility and summary", () => {
  it("renders a labelled figure", () => {
    render(<HealthTrendsChart data={DATA} />);

    expect(
      screen.getByRole("figure").getAttribute("aria-label")
    ).toBe(
      "Monthly health-record counts, from May to Oct"
    );
  });

  it("provides a text alternative with the same monthly values as the chart", () => {
    render(<HealthTrendsChart data={DATA} />);

    const table = screen.getByRole("table", {
      name: "Monthly health-record counts",
    });

    const rows = within(table)
      .getAllByRole("row")
      .slice(1);

    expect(
      rows.map((row) => row.textContent)
    ).toEqual([
      "May0",
      "Jun1",
      "Jul0",
      "Aug0",
      "Sep1",
      "Oct2",
    ]);
  });

  it("provides meaningful accessible table column headings", () => {
    render(<HealthTrendsChart data={DATA} />);

    const table = screen.getByRole("table", {
      name: "Monthly health-record counts",
    });

    const headers = within(table).getAllByRole("columnheader");

    expect(headers.map((header) => header.textContent)).toEqual([
      "Month",
      "Health records (count)",
    ]);
  });

  it("keeps the accessible table synchronized with the supplied data", () => {
    const customData = [
      { month: "Jan", records: 3 },
      { month: "Feb", records: 5 },
      { month: "Mar", records: 4 },
    ];

    render(<HealthTrendsChart data={customData} />);

    const table = screen.getByRole("table", {
      name: "Monthly health-record counts",
    });

    const rows = within(table)
      .getAllByRole("row")
      .slice(1);

    expect(rows.map((row) => row.textContent)).toEqual([
      "Jan3",
      "Feb5",
      "Mar4",
    ]);
  });

  it("summarizes the displayed window in plain language", () => {
    const { container } = render(
      <HealthTrendsChart data={DATA} />
    );

    const caption = container.querySelector("figcaption");

    expect(caption?.textContent).toContain(
      "4 records from May to Oct."
    );

    expect(caption?.textContent).toContain(
      "Busiest month: Oct (2)."
    );
  });

  it("uses the singular for a single record", () => {
    const singleRecordData = ZEROS.map((point, index) =>
      index === 5
        ? { ...point, records: 1 }
        : point
    );

    const { container } = render(
      <HealthTrendsChart data={singleRecordData} />
    );

    expect(
      container.querySelector("figcaption")?.textContent
    ).toContain("1 record from May to Oct.");
  });

  it("repairs invalid numbers instead of crashing", () => {
    const messy = [
      { month: "May", records: -3 },
      { month: "Jun", records: 2.7 },
      { month: "Jul", records: Number.NaN },
      { month: "Aug", records: Number.POSITIVE_INFINITY },
    ];

    const { container } = render(
      <HealthTrendsChart data={messy} />
    );

    expect(container.textContent).not.toMatch(
      /NaN|Infinity|undefined/
    );

    expect(
      container.querySelector("figcaption")?.textContent
    ).toContain("2 records from May to Aug.");
  });
});

/* ============================================================
   LAYOUT
   ============================================================ */

describe("layout", () => {
  it("does not render a duplicate chart title", () => {
    render(<HealthTrendsChart data={DATA} />);

    expect(
      screen.queryByText("Monthly Health Trends")
    ).toBeNull();

    expect(
      screen.queryAllByRole("heading")
    ).toHaveLength(0);
  });

  it("keeps the chart summary outside the SVG visualization", () => {
    const { container } = render(
      <HealthTrendsChart data={DATA} />
    );

    const figure = container.querySelector("figure");
    const svg = container.querySelector("svg");
const caption = figure?.querySelector("figcaption") ?? null;

expect(figure).not.toBeNull();
expect(svg).not.toBeNull();
expect(caption).not.toBeNull();

expect(svg?.contains(caption)).toBe(false);
  });
});
