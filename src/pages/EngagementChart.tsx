import { useState } from "react";
import { DateTime } from "luxon";
import type {
  EngagementBucket,
  EngagementMetric,
  PeriodDetails,
} from "./overviewData";

const series = [
  { key: "conversations_initiated", label: "Conversations", color: "clay" },
  { key: "appointments_booked", label: "Bookings", color: "sage" },
  { key: "leads_captured", label: "Leads", color: "gold" },
] as const;

type Point = { x: number; y: number };

function smoothLine(points: Point[]) {
  return points
    .map(({ x, y }, index) => {
      if (index === 0) return `M ${x} ${y}`;
      const previous = points[index - 1];
      const middle = (previous.x + x) / 2;
      return `C ${middle} ${previous.y}, ${middle} ${y}, ${x} ${y}`;
    })
    .join(" ");
}

function axis(max: number) {
  const target = Math.max(1, max / 4);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step =
    ([1, 2, 2.5, 5, 10].find(
      (size) =>
        size * magnitude >= target && Number.isInteger(size * magnitude),
    ) ?? 10) * magnitude;
  const intervals = max ? Math.ceil(max / step) : 4;
  return {
    ceiling: intervals * step,
    ticks: Array.from({ length: intervals + 1 }, (_, index) => index * step),
  };
}

export default function EngagementChart({
  buckets,
  period,
}: {
  buckets: EngagementBucket[];
  period: PeriodDetails;
}) {
  const [hidden, setHidden] = useState<EngagementMetric[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const visible = series.filter(({ key }) => !hidden.includes(key));
  const max = Math.max(
    0,
    ...buckets.flatMap((bucket) => visible.map(({ key }) => bucket[key])),
  );
  const { ceiling, ticks } = axis(max);
  const positions = buckets.map((_, index) =>
    buckets.length < 2 ? 50 : (index / (buckets.length - 1)) * 100,
  );
  const tickStride = Math.max(1, Math.ceil((buckets.length - 1) / 5));
  const tickPositions = buckets
    .map((_, index) => index)
    .filter(
      (index) =>
        index === 0 ||
        index === buckets.length - 1 ||
        (index % tickStride === 0 && index < buckets.length - tickStride / 2),
    );
  const dateAt = (value: string) =>
    DateTime.fromISO(value).setZone(period.timezone);
  const hourly = period.granularity === "hour";
  const tickLabel = (value: string) =>
    dateAt(value).toFormat(hourly ? "HH:mm" : "d LLL");
  const bucket = active === null ? undefined : buckets[active];
  const activeX = active === null ? 0 : positions[active];
  const focusedLabel =
    bucket &&
    (hourly
      ? `${dateAt(bucket.starts_at).toFormat("HH:mm ZZZZ")} – ${dateAt(bucket.ends_at).toFormat("HH:mm ZZZZ")}`
      : dateAt(bucket.starts_at).toFormat("cccc, d LLL"));
  const y = (value: number) => 100 - (value / ceiling) * 100;

  return (
    <>
      <div
        className="overview-chart-legend"
        role="group"
        aria-label="Chart series"
      >
        {series.map(({ key, label, color }) => {
          const shown = !hidden.includes(key);
          return (
            <button
              key={key}
              aria-pressed={shown}
              data-series={color}
              onClick={() =>
                setHidden((previous) =>
                  shown
                    ? [...previous, key]
                    : previous.filter((item) => item !== key),
                )
              }
            >
              <span className="overview-dot" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      {!buckets.length ? (
        <p className="overview-empty">
          Activity data is unavailable for this period.
        </p>
      ) : (
        <div className="overview-chart">
          <div className="overview-chart-y" aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick} style={{ bottom: `${100 - y(tick)}%` }}>
                {tick.toLocaleString()}
              </span>
            ))}
          </div>
          <div
            className="overview-chart-plot"
            role="group"
            tabIndex={0}
            aria-label={`Customer engagement by ${period.granularity}`}
            aria-description="Use the left and right arrow keys to explore the chart."
            onFocus={() => setActive((value) => value ?? 0)}
            onBlur={() => setActive(null)}
            onPointerMove={(event) => {
              if (event.pointerType === "touch") return;
              const rect = event.currentTarget.getBoundingClientRect();
              const progress = Math.max(
                0,
                Math.min(1, (event.clientX - rect.left) / rect.width),
              );
              setActive(Math.round(progress * (buckets.length - 1)));
            }}
            onPointerLeave={() => setActive(null)}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const progress = Math.max(
                0,
                Math.min(1, (event.clientX - rect.left) / rect.width),
              );
              setActive(Math.round(progress * (buckets.length - 1)));
            }}
            onKeyDown={(event) => {
              const step =
                event.key === "ArrowRight"
                  ? 1
                  : event.key === "ArrowLeft"
                    ? -1
                    : 0;
              if (step) {
                event.preventDefault();
                setActive((value) =>
                  Math.max(
                    0,
                    Math.min(buckets.length - 1, (value ?? 0) + step),
                  ),
                );
              } else if (event.key === "Escape") setActive(null);
            }}
          >
            <svg
              className="overview-plot-svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {ticks.map((tick) => (
                <line
                  className="overview-gridline"
                  key={tick}
                  x1="0"
                  x2="100"
                  y1={y(tick)}
                  y2={y(tick)}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {visible.map(({ key, color }) => {
                const points = buckets.map((value, index) => ({
                  x: positions[index],
                  y: y(value[key]),
                }));
                const line = smoothLine(points);
                return (
                  <g key={key} data-series={color}>
                    {color === "clay" && (
                      <path
                        className="overview-chart-fill"
                        d={`${line} L ${points.at(-1)!.x} 100 L ${points[0].x} 100 Z`}
                      />
                    )}
                    <path
                      className="overview-chart-line"
                      d={line}
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}
              {bucket && visible.length > 0 && (
                <line
                  className="overview-crosshair"
                  x1={activeX}
                  x2={activeX}
                  y1="0"
                  y2="100"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            {bucket &&
              visible.map(({ key, color }) => (
                <span
                  key={key}
                  data-series={color}
                  className="overview-chart-point"
                  style={{ left: `${activeX}%`, top: `${y(bucket[key])}%` }}
                />
              ))}
            {bucket && visible.length > 0 && (
              <div
                className="overview-tooltip"
                style={{
                  left: `max(0px, min(calc(${activeX}% - 82px), calc(100% - 164px)))`,
                }}
                role="status"
              >
                <strong>{focusedLabel}</strong>
                {visible.map(({ key, label, color }) => (
                  <span key={key} data-series={color}>
                    <i className="overview-dot" />
                    {label}
                    <b>{bucket[key].toLocaleString()}</b>
                  </span>
                ))}
              </div>
            )}
            {max === 0 && active === null && (
              <p className="overview-chart-empty">
                {visible.length
                  ? "No activity in this period"
                  : "Select a series to view activity"}
              </p>
            )}
          </div>
          <div className="overview-chart-x" aria-hidden="true">
            {tickPositions.map((index, position) => (
              <span
                key={buckets[index].starts_at}
                data-edge={
                  position === 0
                    ? "start"
                    : position === tickPositions.length - 1
                      ? "end"
                      : undefined
                }
                style={{ left: `${positions[index]}%` }}
              >
                {tickLabel(buckets[index].starts_at)}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
