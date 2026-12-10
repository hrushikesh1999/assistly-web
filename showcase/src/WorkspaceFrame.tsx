import type { ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  Layers3,
  LayoutDashboard,
  MessagesSquare,
  Settings2,
  Users,
} from "lucide-react";
import { Wordmark } from "./brand";
import { showcaseFixture } from "./fixtures";
import { progress } from "./motion";
import "./workspace-scenes.css";

const navigation = [
  ["overview", "Overview", LayoutDashboard],
  ["appointments", "Appointments", CalendarDays],
  ["conversations", "Conversations", MessagesSquare],
  ["contacts", "Customers & leads", Users],
  ["catalogue", "Services & team", Layers3],
  ["knowledge", "Knowledge", BookOpen],
  ["settings", "Business settings", Settings2],
] as const;

export type WorkspacePage = (typeof navigation)[number][0];

export function WorkspaceFrame({
  page,
  children,
}: {
  page: WorkspacePage;
  children: ReactNode;
}) {
  return (
    <section
      className="show-workspace"
      aria-label="Assistly business workspace"
    >
      <aside className="show-sidebar">
        <Wordmark size={45} />
        <div className="show-business">
          <span className="show-avatar">F</span>
          <div>
            <strong>{showcaseFixture.business.name}</strong>
            <small>Business workspace</small>
          </div>
        </div>
        <nav aria-label="Workspace">
          <small>MANAGE</small>
          {navigation.map(([id, title, Icon]) => (
            <div key={id} aria-current={page === id ? "page" : undefined}>
              <Icon size={22} />
              {title}
            </div>
          ))}
        </nav>
        <div className="show-sidebar-footer">
          <span className="show-avatar">R</span>
          <div>
            <strong>Rhea Das</strong>
            <small>{showcaseFixture.business.timeZone}</small>
          </div>
        </div>
      </aside>
      <div className="show-workspace-main">{children}</div>
    </section>
  );
}

export function WorkspaceHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="show-page-heading">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}

export function WorkspaceTabs({
  tabs,
  current,
}: {
  tabs: readonly string[];
  current: string;
}) {
  return (
    <div className="show-tabs">
      {tabs.map((tab) => (
        <span key={tab} aria-current={tab === current ? "true" : undefined}>
          {tab}
        </span>
      ))}
    </div>
  );
}

export function WorkspaceLayer({
  frame,
  from,
  until,
  children,
}: {
  frame: number;
  from: number;
  until: number;
  children: ReactNode;
}) {
  const enterFrames = 12;
  const exitFrames = 6;
  if (frame < from || frame >= until) return null;
  const enter = from === 0 ? 1 : progress(frame, from, enterFrames);
  const exit = progress(frame, until - exitFrames, exitFrames);
  return (
    <div
      className="show-workspace-layer"
      aria-hidden={exit > 0.5}
      style={{
        opacity: enter * (1 - exit),
        transform: `translateX(${(1 - enter) * 18 - exit * 8}px)`,
      }}
    >
      {children}
    </div>
  );
}
