import { useState } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  LayoutDashboard,
  MessagesSquare,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { Badge } from "../ui";
import EngagementChart from "./EngagementChart";
import type { EngagementBucket, PeriodDetails } from "./overviewData";
import {
  bookingDate,
  bookingTimes,
  customer,
  leadEnquiry,
  service,
  studio,
} from "./demoPreviewData";
import "./overview.css";
import "./demoWorkspace.css";

const views = [
  {
    id: "overview",
    label: "Overview",
    short: "Overview",
    icon: LayoutDashboard,
  },
  {
    id: "appointments",
    label: "Appointments",
    short: "Bookings",
    icon: CalendarDays,
  },
  {
    id: "conversations",
    label: "Conversations",
    short: "Inbox",
    icon: MessagesSquare,
  },
  {
    id: "contacts",
    label: "Customers & leads",
    short: "Contacts",
    icon: UsersRound,
  },
] as const;

type View = (typeof views)[number]["id"];

const engagement: EngagementBucket[] = [
  [7, 1, 2],
  [11, 3, 4],
  [8, 2, 3],
  [16, 5, 6],
  [13, 4, 4],
  [22, 7, 9],
  [19, 6, 7],
].map(([conversations, bookings, leads], day) => ({
  starts_at: `2027-02-${13 + day}T00:00:00+05:30`,
  ends_at: `2027-02-${14 + day}T00:00:00+05:30`,
  conversations_initiated: conversations,
  appointments_booked: bookings,
  leads_captured: leads,
}));

const period: PeriodDetails = {
  key: "7d",
  timezone: "Asia/Kolkata",
  granularity: "day",
  starts_at: engagement[0].starts_at,
  ends_at: engagement[6].ends_at,
  previous: {
    starts_at: "2027-02-06T00:00:00+05:30",
    ends_at: engagement[0].starts_at,
  },
};

const metrics = [
  { label: "Conversations", value: 96, color: "clay", icon: MessagesSquare },
  {
    label: "Appointments booked",
    value: 28,
    color: "sage",
    icon: CalendarCheck2,
  },
  { label: "Leads captured", value: 35, color: "gold", icon: UserRoundPlus },
  {
    label: "Unique customers engaged",
    value: 74,
    color: "lilac",
    icon: UsersRound,
  },
];

const activity = [
  {
    label: "Appointment booked",
    detail: `${customer} · ${service}`,
    time: "10:42 AM",
    color: "sage",
    icon: CalendarCheck2,
  },
  {
    label: "Lead captured",
    detail: `${customer} · ${leadEnquiry}`,
    time: "10:39 AM",
    color: "lilac",
    icon: UserRoundPlus,
  },
  {
    label: "Conversation started",
    detail: "Ari Mehta · Website chat",
    time: "10:28 AM",
    color: "clay",
    icon: MessagesSquare,
  },
];

function OverviewPreview() {
  return (
    <>
      <div className="overview-kpis">
        {metrics.map(({ label, value, color, icon: Icon }) => (
          <div key={label} className="overview-kpi">
            <div>
              <span className="overview-icon" data-series={color}>
                <Icon size={16} aria-hidden="true" />
              </span>
              <span>{label}</span>
            </div>
            <strong className="overview-kpi-value">{value}</strong>
          </div>
        ))}
      </div>
      <div className="demo-app-overview">
        <section
          className="overview-panel overview-engagement"
          aria-labelledby="sample-engagement"
        >
          <div className="overview-panel-heading">
            <div>
              <h3 id="sample-engagement">Customer engagement</h3>
              <p>13–19 February</p>
            </div>
          </div>
          <EngagementChart period={period} buckets={engagement} />
        </section>
        <section className="overview-panel" aria-labelledby="sample-activity">
          <div className="overview-panel-heading">
            <div>
              <h3 id="sample-activity">Recent activity</h3>
              <p>Latest across your workspace</p>
            </div>
          </div>
          <ol className="overview-activity-list">
            {activity.map(({ label, detail, time, color, icon: Icon }) => (
              <li key={label}>
                <span className="overview-icon" data-series={color}>
                  <Icon size={15} aria-hidden="true" />
                </span>
                <div className="overview-activity-description">
                  <strong>{label}</strong>
                  <span>{detail}</span>
                </div>
                <time>{time}</time>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}

function AppointmentsPreview() {
  return (
    <section
      className="overview-panel demo-app-records"
      aria-label="Appointment agenda"
    >
      <h4>{bookingDate}</h4>
      <ul className="demo-app-list">
        <li>
          <time>{bookingTimes[0]}</time>
          <div>
            <strong>{service}</strong>
            <span>{customer} · Rhea Das</span>
          </div>
          <Badge tone="green">Booked</Badge>
        </li>
        <li>
          <time>1:30 PM</time>
          <div>
            <strong>Intro consultation</strong>
            <span>Ari Mehta · Rhea Das</span>
          </div>
          <Badge tone="green">Booked</Badge>
        </li>
      </ul>
    </section>
  );
}

function ConversationsPreview() {
  return (
    <div className="overview-panel demo-app-inbox">
      <div className="demo-app-inbox-list">
        <div>
          <span className="demo-preview-avatar" aria-hidden="true">
            MS
          </span>
          <div>
            <strong>{customer}</strong>
            <small>I’d like to book a brand strategy session.</small>
          </div>
        </div>
        <div>
          <span className="demo-preview-avatar" aria-hidden="true">
            AM
          </span>
          <div>
            <strong>Ari Mehta</strong>
            <small>Thanks for moving my consultation.</small>
          </div>
        </div>
      </div>
      <div className="demo-app-thread">
        <div>
          <strong>{customer}</strong>
          <Badge tone="green">AI active</Badge>
        </div>
        <p className="demo-app-outgoing">
          I’d like to book a brand strategy session.
        </p>
        <p>
          Your session with Rhea is confirmed for {bookingDate} at{" "}
          {bookingTimes[0]}.
        </p>
      </div>
    </div>
  );
}

function ContactsPreview() {
  return (
    <div className="demo-app-contacts">
      <section
        className="overview-panel demo-app-records"
        aria-label="Customer directory"
      >
        <h4>Customers</h4>
        <ul className="demo-app-list">
          <li>
            <span className="demo-preview-avatar" aria-hidden="true">
              MS
            </span>
            <div>
              <strong>{customer}</strong>
              <span>maya@example.com</span>
            </div>
          </li>
          <li>
            <span className="demo-preview-avatar" aria-hidden="true">
              AM
            </span>
            <div>
              <strong>Ari Mehta</strong>
              <span>ari@example.com</span>
            </div>
          </li>
        </ul>
      </section>
      <section className="overview-panel demo-app-records" aria-label="Leads">
        <h4>Leads</h4>
        <ul className="demo-app-list">
          <li>
            <span className="overview-icon" data-series="gold">
              <UserRoundPlus size={16} aria-hidden="true" />
            </span>
            <div>
              <strong>{customer}</strong>
              <span>{leadEnquiry}</span>
            </div>
            <Badge tone="amber">New</Badge>
          </li>
        </ul>
      </section>
    </div>
  );
}

const previews = {
  overview: OverviewPreview,
  appointments: AppointmentsPreview,
  conversations: ConversationsPreview,
  contacts: ContactsPreview,
};

export default function DemoWorkspace() {
  const [active, setActive] = useState<View>("overview");
  const title = views.find(({ id }) => id === active)?.label;
  const Preview = previews[active];

  return (
    <figure className="demo-app">
      <figcaption className="demo-app-bar">
        <span>
          <LayoutDashboard size={16} aria-hidden="true" /> {studio} workspace
        </span>
        <span>Sample data</span>
      </figcaption>
      <div className="demo-app-layout">
        <aside className="demo-app-sidebar">
          <div className="business-chip">
            <div className="business-avatar" aria-hidden="true">
              F
            </div>
            <div>
              <strong>{studio}</strong>
              <small>Business workspace</small>
            </div>
          </div>
          <div
            className="demo-app-nav"
            role="group"
            aria-label="Preview workspace views"
          >
            {views.map(({ id, icon: Icon, label, short }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-controls="demo-app-content"
                aria-pressed={active === id}
                onClick={() => setActive(id)}
              >
                <Icon size={17} aria-hidden="true" />
                <span className="demo-app-nav-full">{label}</span>
                <span className="demo-app-nav-short">{short}</span>
              </button>
            ))}
          </div>
        </aside>
        <div className="demo-app-content overview-page" id="demo-app-content">
          <div className="demo-app-title">
            <h3 aria-live="polite">{title}</h3>
            {active === "overview" && <span>Last 7 days</span>}
          </div>
          <div key={active} className="demo-app-view">
            <Preview />
          </div>
        </div>
      </div>
    </figure>
  );
}
