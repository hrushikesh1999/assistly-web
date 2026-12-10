import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  Clock3,
  Layers3,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { allPages, json } from "../api";
import { useWorkspaceApi } from "../workspaceApi";
import { useLabels, useReferences } from "../data";
import { formatTime, localISO } from "../time";
import type { Exception, Hours, Provider, Service } from "../types";
import {
  AddButton,
  Badge,
  Confirm,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageHeader,
  Submit,
  usePage,
} from "../ui";
import "./catalogue.css";

const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function useProviderHours(id: string) {
  const api = useWorkspaceApi();
  return useQuery({
    queryKey: ["hours", id],
    queryFn: ({ signal }) => api<Hours[]>(`/providers/${id}/hours`, { signal }),
    staleTime: 30_000,
  });
}

function Status({ active }: { active: boolean }) {
  return (
    <Badge tone={active ? "green" : "gray"}>
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}

function ServiceCard({
  service,
  edit,
}: {
  service: Service;
  edit: () => void;
}) {
  const price = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: service.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(service.price));
  return (
    <article className="catalogue-card catalogue-service">
      <div className="catalogue-card-top">
        <span className="catalogue-icon">
          <Layers3 size={18} aria-hidden="true" />
        </span>
        <Status active={service.active} />
      </div>
      <h2>{service.name}</h2>
      {service.description && (
        <p className="catalogue-description" title={service.description}>
          {service.description}
        </p>
      )}
      <div className="catalogue-card-footer">
        <div className="catalogue-facts">
          <strong>{price}</strong>
          <span>
            <Clock3 size={13} aria-hidden="true" /> {service.duration_minutes}{" "}
            min
          </span>
        </div>
        <button aria-label={`Edit ${service.name}`} onClick={edit}>
          <Pencil size={14} aria-hidden="true" /> Edit
        </button>
      </div>
    </article>
  );
}

function WeeklyHours({ id }: { id: string }) {
  const hours = useProviderHours(id);
  const displayTime = (time: string) =>
    time.replace(/^(\d{2}:\d{2}):00(?:\.0+)?$/, "$1");
  const days = weekdays.map((day, index) => ({
    day,
    windows: (hours.data ?? [])
      .filter(({ weekday }) => weekday === index)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map(
        ({ starts_at, ends_at }) =>
          `${displayTime(starts_at)}–${displayTime(ends_at)}`,
      ),
  }));
  const groups = new Map<string, string[]>();
  for (const { day, windows } of days) {
    if (!windows.length) continue;
    const key = windows.join(", ");
    groups.set(key, [...(groups.get(key) ?? []), day.slice(0, 3)]);
  }

  return (
    <div className="catalogue-weekly">
      <h3>Weekly hours</h3>
      {hours.isPending ? (
        <p role="status">Loading hours…</p>
      ) : !hours.data ? (
        <p>Weekly hours unavailable.</p>
      ) : (
        <>
          <ul
            className="catalogue-week"
            aria-label="Monday to Sunday working hours"
          >
            {days.map(({ day, windows }) => (
              <li
                key={day}
                data-working={windows.length > 0}
                title={`${day}: ${windows.join(", ") || "Unavailable"}`}
              >
                <span aria-hidden="true">{day.slice(0, 2)}</span>
                <span className="catalogue-day-label">
                  {day}: {windows.join(", ") || "Unavailable"}
                </span>
                <span className="catalogue-day-mark" aria-hidden="true" />
              </li>
            ))}
          </ul>
          {groups.size ? (
            <dl className="catalogue-hours">
              {[...groups].map(([time, days]) => (
                <div key={time}>
                  <dt>{days.join(", ")}</dt>
                  <dd>{time}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>No weekly hours set.</p>
          )}
        </>
      )}
    </div>
  );
}

function ProviderCard({
  provider,
  services,
  servicesLoading,
  edit,
  schedule,
}: {
  provider: Provider;
  services?: Map<string, string>;
  servicesLoading: boolean;
  edit: () => void;
  schedule: () => void;
}) {
  const words = provider.name
    .trim()
    .replace(/^(?:dr|mr|mrs|ms|prof)\.?\s+/i, "")
    .split(/\s+/);
  const initials = [words[0], ...(words.length > 1 ? [words.at(-1)] : [])]
    .map((word) => Array.from(word || "")[0])
    .join("")
    .toLocaleUpperCase();
  const assigned = provider.service_ids.flatMap((id) => {
    const name = services?.get(id);
    return name ? [{ id, name }] : [];
  });
  return (
    <article className="catalogue-card catalogue-provider">
      <div className="catalogue-card-top">
        <span className="catalogue-icon catalogue-avatar" aria-hidden="true">
          {initials}
        </span>
        <div className="catalogue-person">
          <h2>{provider.name}</h2>
          <Status active={provider.active} />
        </div>
      </div>
      <div className="catalogue-assignments">
        <h3>Assigned services</h3>
        {assigned.length ? (
          <ul className="catalogue-tags">
            {assigned.map(({ id, name }) => (
              <li key={id}>{name}</li>
            ))}
          </ul>
        ) : (
          <p>
            {!provider.service_ids.length
              ? "No services assigned."
              : servicesLoading
                ? "Loading services…"
                : "Service names unavailable."}
          </p>
        )}
      </div>
      <WeeklyHours id={provider.id} />
      <div className="catalogue-card-footer">
        <button aria-label={`Schedule for ${provider.name}`} onClick={schedule}>
          <CalendarClock size={15} aria-hidden="true" /> Schedule
        </button>
        <button aria-label={`Edit ${provider.name}`} onClick={edit}>
          <Pencil size={14} aria-hidden="true" /> Edit
        </button>
      </div>
    </article>
  );
}

export default function Catalogue() {
  const [tab, setTab] = useState("services");
  const [edit, setEdit] = useState<Service | Provider | "new" | null>(null);
  const [schedule, setSchedule] = useState<Provider | null>(null);
  const labels = useLabels();
  const api = useWorkspaceApi();
  const showingServices = tab === "services";
  const query = usePage<Service | Provider>(
    showingServices ? "/services" : "/providers",
  );
  const services = useQuery({
    queryKey: ["references", "services"],
    queryFn: () => allPages<Service>("/services", api),
    enabled: !showingServices,
  });
  const names =
    services.data && new Map(services.data.map(({ id, name }) => [id, name]));
  return (
    <div className="catalogue-page workspace-scroll-page">
      <PageHeader
        title="Services & team"
        description="What you offer, who delivers it and when they're available."
        action={
          <AddButton onClick={() => setEdit("new")}>
            Add {showingServices ? "service" : labels.provider}
          </AddButton>
        }
      />
      <div className="tabs" role="group" aria-label="Catalogue view">
        <button
          className={showingServices ? "active" : ""}
          aria-pressed={showingServices}
          onClick={() => setTab("services")}
        >
          Services
        </button>
        <button
          className={!showingServices ? "active" : ""}
          aria-pressed={!showingServices}
          onClick={() => setTab("providers")}
        >
          {labels.provider}s
        </button>
      </div>
      <section
        className="catalogue-content"
        aria-label={
          showingServices ? "Your services" : `Your ${labels.provider}s`
        }
      >
        <div
          key={tab}
          className="workspace-scroll-body"
          role="region"
          aria-label={
            showingServices ? "Service cards" : `${labels.provider} cards`
          }
          tabIndex={0}
        >
          <ErrorNotice
            error={query.error || (!showingServices && services.error)}
          />
          {query.isPending ? (
            <Loading />
          ) : query.data?.length ? (
            <div
              className={`catalogue-grid ${showingServices ? "catalogue-grid-services" : ""}`}
            >
              {query.data.map((row) =>
                "service_ids" in row ? (
                  <ProviderCard
                    key={row.id}
                    provider={row}
                    services={names}
                    servicesLoading={services.isPending}
                    edit={() => setEdit(row)}
                    schedule={() => setSchedule(row)}
                  />
                ) : (
                  <ServiceCard
                    key={row.id}
                    service={row}
                    edit={() => setEdit(row)}
                  />
                ),
              )}
            </div>
          ) : (
            !query.error && (
              <Empty>
                Add your first {showingServices ? "service" : labels.provider}{" "}
                to get started.
              </Empty>
            )
          )}
        </div>
        {query.pagination}
      </section>
      {edit && (
        <CatalogueForm
          key={tab + (edit === "new" ? "new" : edit.id)}
          kind={tab}
          record={edit === "new" ? undefined : edit}
          close={() => setEdit(null)}
        />
      )}
      {schedule && (
        <Schedule provider={schedule} close={() => setSchedule(null)} />
      )}
    </div>
  );
}

function CatalogueForm({
  kind,
  record,
  close,
}: {
  kind: string;
  record?: Service | Provider;
  close: () => void;
}) {
  const api = useWorkspaceApi();
  const cache = useQueryClient();
  const refs = useReferences();
  const labels = useLabels();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  return (
    <Modal
      title={`${record ? "Edit" : "Add"} ${kind === "services" ? "service" : labels.provider}`}
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setBusy(true);
          setError(undefined);
          try {
            const base = {
              name: String(form.get("name")).trim(),
              active: form.get("active") === "on",
            };
            const body =
              kind === "services"
                ? {
                    ...base,
                    description: form.get("description"),
                    duration_minutes: Number(form.get("duration")),
                    price: String(form.get("price")),
                    currency: String(form.get("currency")).toUpperCase(),
                  }
                : { ...base, service_ids: form.getAll("service_ids") };
            await api(
              `/${kind}${record ? `/${record.id}` : ""}`,
              json(record ? "PUT" : "POST", body),
            );
            await cache.invalidateQueries();
            close();
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Name">
          <input
            name="name"
            required
            maxLength={200}
            defaultValue={record?.name}
          />
        </Field>
        {kind === "services" ? (
          <>
            <Field label="Description">
              <textarea
                name="description"
                maxLength={5000}
                defaultValue={(record as Service)?.description}
              />
            </Field>
            <div className="form-grid">
              <Field label="Duration (minutes)">
                <input
                  name="duration"
                  type="number"
                  required
                  min={5}
                  max={480}
                  defaultValue={(record as Service)?.duration_minutes || 30}
                />
              </Field>
              <Field label="Price">
                <input
                  name="price"
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  max="9999999999.99"
                  defaultValue={(record as Service)?.price || 0}
                />
              </Field>
              <Field label="Currency">
                <input
                  name="currency"
                  pattern="[A-Za-z]{3}"
                  maxLength={3}
                  required
                  defaultValue={(record as Service)?.currency || "INR"}
                />
              </Field>
            </div>
          </>
        ) : (
          <fieldset>
            <legend>Assigned services</legend>
            <ErrorNotice error={refs.error} />
            {refs.loading ? (
              <Loading />
            ) : (
              refs.services.map((s) => (
                <label className="check-row" key={s.id}>
                  <input
                    name="service_ids"
                    type="checkbox"
                    value={s.id}
                    defaultChecked={(record as Provider)?.service_ids.includes(
                      s.id,
                    )}
                  />
                  {s.name}
                  {!s.active && " (inactive)"}
                </label>
              ))
            )}
          </fieldset>
        )}
        <label className="check-row">
          <input
            name="active"
            type="checkbox"
            defaultChecked={record?.active ?? true}
          />{" "}
          Active
        </label>
        <ErrorNotice error={error} />
        <div className="form-actions">
          <Submit busy={busy} disabled={kind !== "services" && refs.loading} />
        </div>
      </form>
    </Modal>
  );
}
function Schedule({
  provider,
  close,
}: {
  provider: Provider;
  close: () => void;
}) {
  const api = useWorkspaceApi();
  const hours = useProviderHours(provider.id);
  const exceptions = useQuery({
    queryKey: ["exceptions", provider.id],
    queryFn: () => api<Exception[]>(`/providers/${provider.id}/exceptions`),
  });
  return (
    <Modal title={`${provider.name} · Schedule`} close={close}>
      <p className="quiet small">
        Weekly hours and dated changes use your business timezone.
      </p>
      <ErrorNotice error={hours.error || exceptions.error} />
      {hours.isPending ? (
        <Loading />
      ) : (
        hours.data && <HoursForm provider={provider} initial={hours.data} />
      )}
      <hr />
      <Exceptions
        provider={provider}
        rows={exceptions.data || []}
        loading={exceptions.isPending}
      />
    </Modal>
  );
}
function HoursForm({
  provider,
  initial,
}: {
  provider: Provider;
  initial: Hours[];
}) {
  const api = useWorkspaceApi();
  const cache = useQueryClient();
  const [rows, setRows] = useState<Hours[]>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(undefined);
        setSaved(false);
        try {
          await api(
            `/providers/${provider.id}/hours`,
            json(
              "PUT",
              rows.map(({ weekday, starts_at, ends_at }) => ({
                weekday,
                starts_at,
                ends_at,
              })),
            ),
          );
          await cache.invalidateQueries();
          setSaved(true);
        } catch (err) {
          setError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Weekly hours</h3>
      <p className="quiet small">
        Add separate windows for breaks. Split overnight hours across two days.
      </p>
      {rows.map((row, i) => (
        <div className="hours-row" key={i}>
          <Field label="Day">
            <select
              value={row.weekday}
              onChange={(e) =>
                setRows((rs) =>
                  rs.map((r, n) =>
                    n === i ? { ...r, weekday: Number(e.target.value) } : r,
                  ),
                )
              }
            >
              {weekdays.map((d, n) => (
                <option value={n} key={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label="From">
            <input
              type="time"
              required
              value={row.starts_at.slice(0, 5)}
              onChange={(e) =>
                setRows((rs) =>
                  rs.map((r, n) =>
                    n === i ? { ...r, starts_at: e.target.value } : r,
                  ),
                )
              }
            />
          </Field>
          <Field label="Until">
            <input
              type="time"
              required
              min={row.starts_at.slice(0, 5)}
              value={row.ends_at.slice(0, 5)}
              onChange={(e) =>
                setRows((rs) =>
                  rs.map((r, n) =>
                    n === i ? { ...r, ends_at: e.target.value } : r,
                  ),
                )
              }
            />
          </Field>
          <button
            type="button"
            className="icon-button"
            aria-label="Remove time window"
            onClick={() => setRows((rs) => rs.filter((_, n) => n !== i))}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <button
        type="button"
        disabled={rows.length >= 50}
        onClick={() =>
          setRows((rs) => [
            ...rs,
            { weekday: 0, starts_at: "09:00", ends_at: "17:00" },
          ])
        }
      >
        <Plus size={16} /> Add window
      </button>
      <ErrorNotice error={error} />
      {saved && (
        <p role="status" className="success-text">
          Weekly hours saved.
        </p>
      )}
      <div className="form-actions">
        <Submit busy={busy}>Save weekly hours</Submit>
      </div>
    </form>
  );
}
function Exceptions({
  provider,
  rows,
  loading,
}: {
  provider: Provider;
  rows: Exception[];
  loading: boolean;
}) {
  const api = useWorkspaceApi();
  const { zone } = useLabels();
  const cache = useQueryClient();
  const [remove, setRemove] = useState<Exception | null>(null);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <h3>Time off & extra availability</h3>
      <p className="quiet small">
        Times in {zone}. Blocked time takes priority over extra hours.
      </p>
      {loading ? (
        <Loading />
      ) : (
        rows.map((r) => (
          <div className="exception-row" key={r.id}>
            <div>
              <Badge tone={r.available ? "green" : "amber"}>
                {r.available ? "Extra availability" : "Blocked"}
              </Badge>
              <p>
                {formatTime(r.starts_at, zone)} – {formatTime(r.ends_at, zone)}
              </p>
            </div>
            <button
              aria-label="Delete schedule exception"
              onClick={() => setRemove(r)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))
      )}
      {rows.length === 200 && (
        <p className="quiet">
          Showing the first 200 exceptions (backend limit).
        </p>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          setBusy(true);
          setError(undefined);
          try {
            await api(
              `/providers/${provider.id}/exceptions`,
              json("POST", {
                starts_at: localISO(String(data.get("start")), zone),
                ends_at: localISO(String(data.get("end")), zone),
                available: data.get("type") === "extra",
              }),
            );
            await cache.invalidateQueries();
            form.reset();
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <Field label="From">
            <input name="start" type="datetime-local" required />
          </Field>
          <Field label="Until">
            <input name="end" type="datetime-local" required />
          </Field>
        </div>
        <Field label="Type">
          <select name="type">
            <option value="blocked">Blocked time</option>
            <option value="extra">Extra availability</option>
          </select>
        </Field>
        <ErrorNotice error={error} />
        <Submit busy={busy}>Add dated change</Submit>
      </form>
      {remove && (
        <Confirm
          title="Delete dated change?"
          close={() => setRemove(null)}
          action={async () => {
            await api(
              `/providers/${provider.id}/exceptions/${remove.id}`,
              json("DELETE"),
            );
            await cache.invalidateQueries();
          }}
          label="Delete change"
          danger
        >
          This will recalculate availability. Existing bookings must still fit
          the schedule.
        </Confirm>
      )}
    </>
  );
}
