import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  Clock3,
  MessagesSquare,
  Sparkles,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { DateTime } from "luxon";
import { Link } from "react-router-dom";
import { useBusiness, useLabels } from "../data";
import { useDemoWorkspace } from "../demo/context";
import { formatClock, formatTime } from "../time";
import { ErrorNotice, Loading, PageHeader } from "../ui";
import { useWorkspaceApi } from "../workspaceApi";
import EngagementChart from "./EngagementChart";
import type {
  NamedCount,
  OverviewActivity,
  OverviewPeriod,
  OverviewResponse,
  PeriodDetails,
  PeriodMetric,
} from "./overviewData";
import "./overview.css";

const periods = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
] as const;

const metrics = [
  {
    key: "conversations_initiated",
    label: "Conversations",
    icon: MessagesSquare,
    color: "clay",
  },
  {
    key: "appointments_booked",
    label: "Appointments booked",
    icon: CalendarCheck2,
    color: "sage",
  },
  {
    key: "leads_captured",
    label: "Leads captured",
    icon: UserRoundPlus,
    color: "gold",
  },
  {
    key: "unique_customers_engaged",
    label: "Unique customers engaged",
    icon: UsersRound,
    color: "lilac",
  },
] as const;

const activityTypes = {
  appointment_booked: {
    label: "Appointment booked",
    icon: CalendarCheck2,
    color: "sage",
    path: "/appointments",
  },
  appointment_cancelled: {
    label: "Appointment cancelled",
    icon: CalendarX2,
    color: "clay",
    path: "/appointments",
  },
  appointment_rescheduled: {
    label: "Appointment rescheduled",
    icon: CalendarClock,
    color: "gold",
    path: "/appointments",
  },
  conversation_started: {
    label: "Conversation started",
    icon: MessagesSquare,
    color: "clay",
    path: "/conversations",
  },
  lead_captured: {
    label: "Lead captured",
    icon: UserRoundPlus,
    color: "lilac",
    path: "/contacts?tab=leads",
  },
} as const;

function Comparison({ metric }: { metric: PeriodMetric }) {
  const change = metric.change_percent;
  if (change == null)
    return (
      <span>Previous period: {metric.previous_value.toLocaleString()}</span>
    );
  const Trend = change > 0 ? ArrowUp : change < 0 ? ArrowDown : null;
  return (
    <>
      <span
        className="overview-trend"
        data-direction={change > 0 ? "up" : change < 0 ? "down" : "flat"}
      >
        {Trend && <Trend size={12} aria-hidden="true" />}
        {change > 0 ? "+" : ""}
        {change.toLocaleString(undefined, { maximumFractionDigits: 2 })}%
      </span>
      <span>vs previous period</span>
    </>
  );
}

function periodLabel(period: PeriodDetails) {
  const start = DateTime.fromISO(period.starts_at).setZone(period.timezone);
  const last = DateTime.fromISO(period.ends_at)
    .setZone(period.timezone)
    .minus({ milliseconds: 1 });
  return start.hasSame(last, "day")
    ? start.toFormat("d LLL yyyy")
    : `${start.toFormat(start.year === last.year ? "d LLL" : "d LLL yyyy")} – ${last.toFormat("d LLL yyyy")}`;
}

function TodaySchedule({
  schedule,
  loading,
  base,
  zone,
  customer,
}: {
  schedule?: OverviewResponse["today_schedule"];
  loading: boolean;
  base: string;
  zone: string;
  customer: string;
}) {
  return (
    <section
      className="overview-panel overview-schedule"
      aria-labelledby="overview-schedule-title"
    >
      <div className="overview-panel-heading">
        <div>
          <h2 id="overview-schedule-title">Today’s schedule</h2>
          <p>
            {schedule
              ? `${schedule.total_count.toLocaleString()} scheduled`
              : "Today’s appointments"}
          </p>
        </div>
        <Link className="overview-link" to={base + "/appointments"}>
          Appointments <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
      {loading ? (
        <Loading />
      ) : schedule?.appointments?.length ? (
        <ol
          className="overview-timeline overview-list-scroll"
          aria-label="Today's appointments"
          tabIndex={0}
        >
          {schedule.appointments.map((appointment) => (
            <li key={appointment.id}>
              <time
                dateTime={appointment.starts_at}
                title={`${formatTime(appointment.starts_at, zone)}–${formatClock(appointment.ends_at, zone)}`}
              >
                {formatClock(appointment.starts_at, zone)}
              </time>
              <div>
                <strong>
                  {appointment.customer_name?.trim() || `Unnamed ${customer}`}
                </strong>
                <span>
                  {appointment.service_name} · {appointment.provider_name}
                </span>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="overview-empty">
          {schedule
            ? "No appointments scheduled for today."
            : "Today’s schedule is unavailable."}
        </p>
      )}
      {schedule &&
        schedule.total_count > (schedule.appointments?.length ?? 0) && (
          <p className="overview-list-note">
            Showing {schedule.appointments?.length ?? 0} of{" "}
            {schedule.total_count.toLocaleString()} appointments.
          </p>
        )}
    </section>
  );
}

function RecentActivity({
  events,
  loading,
  base,
  zone,
  customer,
}: {
  events?: OverviewActivity[];
  loading: boolean;
  base: string;
  zone: string;
  customer: string;
}) {
  return (
    <section
      className="overview-panel overview-activity"
      aria-labelledby="overview-activity-title"
    >
      <div className="overview-panel-heading">
        <div>
          <h2 id="overview-activity-title">Recent activity</h2>
          <p>Latest events across your workspace</p>
        </div>
        <Clock3 className="overview-quiet-icon" size={19} aria-hidden="true" />
      </div>
      {loading ? (
        <Loading />
      ) : events?.length ? (
        <ol
          className="overview-activity-list overview-list-scroll"
          aria-label="Recent events"
          tabIndex={0}
        >
          {events.map((event) => {
            const type = activityTypes[event.type];
            if (!type) return null;
            const timestamp = DateTime.fromISO(event.timestamp).setZone(zone);
            return (
              <li key={event.id}>
                <span className="overview-icon" data-series={type.color}>
                  <type.icon size={16} aria-hidden="true" />
                </span>
                <div className="overview-activity-description">
                  <Link to={base + type.path}>
                    {type.label}
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                  <span>
                    {event.customer_name?.trim() || `Unnamed ${customer}`}
                  </span>
                </div>
                <time
                  dateTime={event.timestamp}
                  title={formatTime(event.timestamp, zone)}
                >
                  {timestamp.toRelative({ style: "short" })}
                </time>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="overview-empty">
          {events
            ? "Activity will appear here as it happens."
            : "Recent activity is unavailable."}
        </p>
      )}
    </section>
  );
}

function RankedBars({
  title,
  rows,
  color,
  empty,
}: {
  title: string;
  rows?: NamedCount[];
  color: string;
  empty: string;
}) {
  const max = Math.max(1, ...(rows ?? []).map(({ count }) => count));
  return (
    <div className="overview-insight">
      <h3>{title}</h3>
      {rows?.length ? (
        <ol
          className="overview-bars overview-list-scroll"
          aria-label={title}
          tabIndex={0}
          data-series={color}
        >
          {rows.map(({ id, name, count }) => (
            <li key={id}>
              <span>{name}</span>
              <strong>{count.toLocaleString()}</strong>
              <div className="overview-bar-track" aria-hidden="true">
                <div style={{ width: `${(count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="overview-empty">{rows ? empty : "Data unavailable."}</p>
      )}
    </div>
  );
}

function AppointmentInsights({
  insights,
  loading,
  provider,
}: {
  insights?: OverviewResponse["appointment_insights"];
  loading: boolean;
  provider: string;
}) {
  const breakdown = insights?.status_breakdown;
  const total = breakdown ? breakdown.booked + breakdown.cancelled : 0;
  const booked = total && breakdown ? (breakdown.booked / total) * 100 : 0;
  return (
    <section
      className="overview-panel overview-insights"
      aria-labelledby="overview-insights-title"
    >
      <div className="overview-panel-heading">
        <div>
          <h2 id="overview-insights-title">Appointment insights</h2>
          <p>Appointments scheduled in the selected period</p>
        </div>
      </div>
      {loading ? (
        <Loading />
      ) : (
        <div className="overview-insight-grid">
          <div className="overview-insight">
            <h3>Appointment breakdown</h3>
            {breakdown ? (
              <div className="overview-breakdown">
                <div
                  className="overview-donut"
                  style={{
                    background: total
                      ? `conic-gradient(var(--overview-sage) 0% ${booked}%, var(--overview-clay) ${booked}% 100%)`
                      : undefined,
                  }}
                >
                  <div>
                    <strong>{total.toLocaleString()}</strong>
                    <small>Total</small>
                  </div>
                </div>
                <dl>
                  <div data-series="sage">
                    <dt>
                      <i className="overview-dot" /> Booked
                    </dt>
                    <dd>{breakdown.booked.toLocaleString()}</dd>
                  </div>
                  <div data-series="clay">
                    <dt>
                      <i className="overview-dot" /> Cancelled
                    </dt>
                    <dd>{breakdown.cancelled.toLocaleString()}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <p className="overview-empty">Data unavailable.</p>
            )}
          </div>
          <RankedBars
            title="Popular services"
            rows={insights?.most_booked_services}
            color="clay"
            empty="No booked services in this period."
          />
          <RankedBars
            title={`By ${provider}`}
            rows={insights?.appointments_by_provider}
            color="sage"
            empty="No appointments in this period."
          />
        </div>
      )}
    </section>
  );
}

function AssistantInsights({
  insights,
  loading,
}: {
  insights?: OverviewResponse["assistant_insights"];
  loading: boolean;
}) {
  const rows = [
    {
      label: "Customer messages received",
      value: insights?.customer_messages_received,
    },
    {
      label: "Assistant messages recorded",
      value: insights?.assistant_messages_recorded,
    },
    {
      label: "Bookings confirmed through the assistant",
      value: insights?.appointments_booked,
    },
  ];
  return (
    <section
      className="overview-panel overview-assistant"
      aria-labelledby="overview-assistant-title"
    >
      <div className="overview-panel-heading">
        <div>
          <h2 id="overview-assistant-title">AI assistant insights</h2>
          <p>Recorded activity in the selected period</p>
        </div>
        <span className="overview-icon" data-series="clay">
          <Sparkles size={18} aria-hidden="true" />
        </span>
      </div>
      {loading ? (
        <Loading />
      ) : (
        <dl>
          {rows.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value?.toLocaleString() ?? "—"}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default function Overview() {
  const api = useWorkspaceApi();
  const demo = useDemoWorkspace();
  const { data: business } = useBusiness();
  const labels = useLabels();
  const base = demo ? "/demo/dashboard" : "";
  const [period, setPeriod] = useState<OverviewPeriod>("7d");
  const query = useQuery({
    queryKey: ["overview", demo?.session.business_id ?? "admin", period],
    queryFn: ({ signal }) =>
      api<OverviewResponse>(`/overview?period=${period}`, { signal }),
    placeholderData: keepPreviousData,
  });
  const data = query.isPlaceholderData ? undefined : query.data;
  const periodInfo = data?.period;
  const loading = query.isPending || query.isPlaceholderData;
  const zone = query.data?.period?.timezone || labels.zone;
  return (
    <div className="overview-page workspace-scroll-page">
      <PageHeader
        title="Overview"
        description={
          business?.name
            ? `Here’s what’s happening at ${business.name}.`
            : "Customer engagement and bookings across your workspace."
        }
        action={
          <div
            className="overview-period"
            role="group"
            aria-label="Analytics period"
          >
            {periods.map(({ key, label }) => (
              <button
                key={key}
                aria-pressed={period === key}
                onClick={() => setPeriod(key)}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
      <section className="overview-content" aria-label="Business performance">
        <div
          className="workspace-scroll-body overview-scroll"
          role="region"
          tabIndex={0}
          aria-label="Overview dashboard"
        >
          <ErrorNotice error={query.error} />
          {query.isError && (
            <button
              className="overview-retry"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              Retry overview
            </button>
          )}
          <div className="overview-kpis" aria-busy={loading}>
            {metrics.map(({ key, label, icon: Icon, color }) => {
              const metric = data?.metrics?.[key];
              return (
                <article key={key} className="overview-kpi">
                  <div>
                    <span className="overview-icon" data-series={color}>
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <h2>{label}</h2>
                  </div>
                  <strong className="overview-kpi-value">
                    {metric?.value.toLocaleString() ?? (loading ? "…" : "—")}
                  </strong>
                  <div className="overview-comparison">
                    {metric ? (
                      <Comparison metric={metric} />
                    ) : (
                      <span>
                        {loading ? "Loading period…" : "Data unavailable"}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <div className="overview-main-grid">
            <section
              className="overview-panel overview-engagement"
              aria-labelledby="overview-engagement-title"
            >
              <div className="overview-panel-heading">
                <div>
                  <h2 id="overview-engagement-title">Customer engagement</h2>
                  <p>
                    {periodInfo
                      ? `${periodLabel(periodInfo)} · includes today so far`
                      : "Conversations, bookings and leads"}
                  </p>
                </div>
              </div>
              {loading ? (
                <Loading />
              ) : periodInfo && data?.engagement_trends ? (
                <EngagementChart
                  key={periodInfo.key}
                  buckets={data.engagement_trends}
                  period={periodInfo}
                />
              ) : (
                <p className="overview-empty">
                  Engagement data is unavailable.
                </p>
              )}
            </section>
            <TodaySchedule
              schedule={query.data?.today_schedule}
              loading={query.isPending}
              base={base}
              zone={zone}
              customer={labels.customer}
            />
          </div>
          <AppointmentInsights
            insights={data?.appointment_insights}
            loading={loading}
            provider={labels.provider}
          />
          <div className="overview-bottom-grid">
            <RecentActivity
              events={query.data?.recent_activity}
              loading={query.isPending}
              base={base}
              zone={zone}
              customer={labels.customer}
            />
            <AssistantInsights
              insights={data?.assistant_insights}
              loading={loading}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
