import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { ChartLine } from "lucide-react";
import { PageHeader, PageState, TypeIcon } from "../components/ui";
import { config } from "../config";
import { t } from "../i18n";
import { useData, useSession } from "../session";
import type { Child } from "../types";
import { ChildHeader } from "./Child";

/** The path, title, and model of each report. */
const REPORTS: [string, string, string][] = [
  ["bmi/bmi", "Body Mass Index (BMI)", "bmi"],
  ["changes/amounts", "Diaper Change Amounts", "diaperchange"],
  ["changes/types", "Diaper Change Types", "diaperchange"],
  ["changes/intervals", "Diaper Intervals", "diaperchange"],
  ["changes/lifetimes", "Diaper Lifetimes", "diaperchange"],
  ["feeding/amounts", "Feeding Amounts", "feeding"],
  ["feeding/duration", "Feeding Durations (Average)", "feeding"],
  ["feeding/intervals", "Feeding Intervals", "feeding"],
  ["feeding/pattern", "Feeding Pattern", "feeding"],
  [
    "head-circumference/head-circumference",
    "Head Circumference",
    "head_circumference",
  ],
  ["height/height", "Height", "height"],
  ["height/boy", "WHO Height Percentiles for Boys in cm", "height"],
  ["height/girl", "WHO Height Percentiles for Girls in cm", "height"],
  ["medication/frequency", "Medication Frequency", "medication"],
  ["medication/intervals", "Medication Intervals", "medication"],
  ["pumping/amounts", "Pumping Amounts", "pumping"],
  ["sleep/pattern", "Sleep Pattern", "sleep"],
  ["sleep/totals", "Sleep Totals", "sleep"],
  ["temperature/temperature", "Temperature", "temperature"],
  ["tummy-time/duration", "Tummy Time Durations (Sum)", "tummytime"],
  ["weight/weight", "Weight", "weight"],
  ["weight/boy", "WHO Weight Percentiles for Boys in kg", "weight"],
  ["weight/girl", "WHO Weight Percentiles for Girls in kg", "weight"],
];

export function ReportListPage() {
  const { pathname } = useLocation();
  const { can } = useSession();
  const { data, error, reload } = useData<{ child: Child }>(pathname);
  if (!data) return <PageState error={error} reload={reload} />;
  return (
    <>
      <ChildHeader child={data.child} />
      <ul className="link-grid">
        {REPORTS.filter(([, , model]) =>
          can(`core.view_${model.replace("_", "")}`),
        ).map(([path, title, model]) => (
          <li key={path}>
            <Link to={`${pathname}/${path}/`}>
              <TypeIcon type={model} />
              {t(title)}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

declare const Plotly: any;
let graphScript: Promise<void> | undefined;

/** Load the same graph library the Django pages use, when first needed. */
function loadGraphScript() {
  graphScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = config.graphScript;
    script.onload = () => {
      Plotly.setPlotConfig({ locale: config.locale });
      resolve();
    };
    script.onerror = () => {
      graphScript = undefined;
      reject();
    };
    document.head.append(script);
  });
  return graphScript;
}

// In this order for the color blind. Checked on the background of the graph.
const PALETTE = [
  "#3987e5",
  "#d95926",
  "#199e70",
  "#c98500",
  "#d55181",
  "#9085e9",
];

/** The colors that are set by the server, for its own background. */
const COLORS: Record<string, string> = {
  red: PALETTE[4],
  orange: PALETTE[3],
  green: PALETTE[2],
  "rgb(31, 119, 180)": PALETTE[0],
  "rgb(255, 127, 14)": PALETTE[1],
  "rgb(44, 160, 44)": PALETTE[2],
  "rgb(214, 39, 40)": PALETTE[3],
  "rgb(148, 103, 189)": PALETTE[4],
  "rgb(140, 86, 75)": PALETTE[5],
  // Asleep in the sleep pattern.
  "rgb(35, 110, 150)": PALETTE[5],
};

/** Time awake stays in the background of the sleep pattern. */
const SLEEP_PATTERN_COLORS = { ...COLORS, "rgb(44, 160, 44)": "#322d47" };

function recolor(value: any, colors: Record<string, string>): any {
  if (typeof value === "string") return colors[value] ?? value;
  if (Array.isArray(value)) return value.map((item) => recolor(item, colors));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, recolor(item, colors)]),
    );
  }
  return value;
}

function Graph({
  figure,
  colors,
}: {
  figure: { data: any[]; layout: any };
  colors: Record<string, string>;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const target = element.current!;
    let active = true;
    const styles = getComputedStyle(document.documentElement);
    const color = (name: string) => styles.getPropertyValue(name).trim();
    const axis = (options: any) => ({
      ...options,
      automargin: true,
      gridcolor: color("--line"),
      zerolinecolor: color("--line"),
      title: { ...options?.title, font: { color: color("--muted") } },
      ...(options?.rangeselector && {
        rangeselector: {
          ...options.rangeselector,
          bgcolor: color("--raised"),
          activecolor: "#6a5a2f",
          x: 0,
          y: 1.02,
          yanchor: "bottom",
        },
      }),
    });

    loadGraphScript()
      .then(() => {
        if (!active) return;
        const { layout } = figure;
        setState("ready");
        return Plotly.newPlot(
          target,
          figure.data.map((trace) => ({
            ...trace,
            ...(trace.line && { line: recolor(trace.line, colors) }),
            ...(trace.type === "bar" && {
              marker: {
                ...recolor(trace.marker, colors),
                line: { color: color("--surface"), width: 1 },
              },
            }),
          })),
          {
            ...layout,
            // The page already has the title.
            title: undefined,
            annotations: layout.annotations?.map((annotation: any) => ({
              ...annotation,
              // Next to each other, these only fit on a small screen upright.
              ...(target.clientWidth < 600 && {
                textangle: -90,
                yanchor: "bottom",
              }),
            })),
            autosize: true,
            colorway: PALETTE,
            paper_bgcolor: "rgba(0,0,0,0)",
            plot_bgcolor: "rgba(0,0,0,0)",
            font: { color: color("--text"), family: color("--font"), size: 13 },
            margin: { t: 48, r: 12, b: 40, l: 12 },
            xaxis: axis(layout.xaxis),
            yaxis: axis(layout.yaxis),
            legend: {
              orientation: "h",
              yref: "container",
              y: 0,
              yanchor: "bottom",
            },
          },
          { responsive: true, displaylogo: false },
        );
      })
      .catch(() => active && setState("failed"));

    return () => {
      active = false;
      if (typeof Plotly !== "undefined") Plotly.purge(target);
    };
  }, [figure, colors]);

  return (
    <div className="panel graph">
      {state === "loading" && <PageState />}
      {state === "failed" && <p>{t("The graph could not be loaded.")}</p>}
      <div ref={element} style={{ height: figure.layout.height }} />
    </div>
  );
}

export function ReportPage() {
  const { pathname } = useLocation();
  const { data, error, reload } = useData<{ child: Child; figure: any }>(
    pathname,
  );
  if (!data) return <PageState error={error} reload={reload} />;
  const [list, path] = pathname.split("/reports/");
  const report = REPORTS.find(([key]) => `${key}/` === path);
  if (!report) return <PageState error={404} />;
  return (
    <>
      <ChildHeader child={data.child} />
      <PageHeader
        title={t(report[1])}
        back={{ path: `${list}/reports`, label: t("Reports") }}
      />
      {data.figure?.layout.title?.text?.includes("<sup>") && (
        <p className="help">{t("Percentiles plotted by corrected age")}</p>
      )}
      {data.figure ? (
        <Graph
          figure={data.figure}
          colors={path === "sleep/pattern/" ? SLEEP_PATTERN_COLORS : COLORS}
        />
      ) : (
        <div className="state">
          <ChartLine size={36} aria-hidden="true" />
          <p>{t("There is not enough data to generate this report.")}</p>
        </div>
      )}
    </>
  );
}
