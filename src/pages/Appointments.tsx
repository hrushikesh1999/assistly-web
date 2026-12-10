import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarX,
  ChevronLeft,
  ChevronRight,
  Clock3,
  List,
  ListTodo,
  RefreshCw,
} from "lucide-react";
import { DateTime } from "luxon";
import { json } from "../api";
import { useWorkspaceApi } from "../workspaceApi";
import { useDemoWorkspace } from "../demo/context";
import { useBusiness, useLabels, useReferences } from "../data";
import { formatClock, formatTime, today } from "../time";
import type { Appointment, Customer, Slot } from "../types";
import {
  AddButton,
  Confirm,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageHeader,
  Submit,
  usePage,
} from "../ui";
import {
  AppointmentAgenda,
  AppointmentDetails,
  AppointmentList,
  WeekCalendar,
} from "./AppointmentViews";
import {
  appointmentWeek,
  chronological,
  weekRange,
} from "./appointmentSchedule";
import "./appointments.css";

const views = [
  { label: "Calendar", icon: CalendarDays },
  { label: "Agenda", icon: ListTodo },
  { label: "List", icon: List },
] as const;

const metrics = [
  {
    key: "today_scheduled",
    label: "Today's appointments",
    icon: CalendarCheck,
  },
  { key: "upcoming", label: "Upcoming appointments", icon: CalendarClock },
  { key: "cancelled_this_week", label: "Cancelled this week", icon: CalendarX },
] as const;

type AppointmentSummary = Record<(typeof metrics)[number]["key"], number>;
type View = (typeof views)[number]["label"];

export default function Appointments() {
  const api = useWorkspaceApi();
  const demo = useDemoWorkspace();
  const business = useBusiness();
  const labels = useLabels();
  const refs = useReferences();
  const cache = useQueryClient();
  const [view, setView] = useState<View>(() =>
    window.matchMedia("(max-width: 900px)").matches ? "Agenda" : "Calendar",
  );
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null);
  const [provider, setProvider] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [edit, setEdit] = useState<Appointment | "new" | null>(null);
  const [cancel, setCancel] = useState<Appointment | null>(null);
  const week = appointmentWeek(labels.zone, selectedWeek);
  const filters = new URLSearchParams();
  if (provider) filters.set("provider_id", provider);
  if (status) filters.set("status", status);
  const paginated = view === "List";
  const list = usePage<Appointment>("/appointments", {
    filters: filters.toString(),
    limit: 50,
    enabled: paginated,
  });
  const range = new URLSearchParams(weekRange(week.start, week.end));
  for (const [key, value] of filters) range.set(key, value);
  const weekly = useQuery({
    queryKey: ["appointments", "week", range.toString()],
    queryFn: ({ signal }) =>
      api<Appointment[]>(`/appointments?${range}`, { signal }),
    enabled: !paginated && !!business.data?.timezone && week.start.isValid,
  });
  const summary = useQuery({
    queryKey: ["appointments", "summary"],
    queryFn: ({ signal }) =>
      api<AppointmentSummary>("/appointments/summary", { signal }),
  });
  const query = paginated ? list : weekly;
  const appointments = paginated
    ? (query.data ?? [])
    : chronological(query.data ?? []);
  const selectedRecord =
    selected && (query.data?.find(({ id }) => id === selected.id) ?? selected);
  const loading = query.isPending || refs.loading;
  const error = query.error || refs.error || (!paginated && business.error);
  const invalidTimezone =
    !paginated &&
    !!business.data &&
    (!business.data.timezone || !week.start.isValid);
  const busy = query.isFetching || summary.isFetching;
  const describe = (appointment: Appointment) => {
    const customer = refs.customers.find(
      ({ id }) => id === appointment.customer_id,
    );
    const contact = customer?.contact;
    const contactPhone =
      contact && /^\+?[\d().\s-]{7,}$/.test(contact) && /\d/.test(contact)
        ? contact
        : null;
    return {
      customer: customer?.name || "Unnamed contact",
      phone: appointment.patient_phone || contactPhone,
      contact: contact === contactPhone ? null : contact,
      provider:
        refs.providers.find(({ id }) => id === appointment.provider_id)?.name ||
        labels.provider,
      service:
        refs.services.find(({ id }) => id === appointment.service_id)?.name ||
        "Service",
    };
  };
  const viewProps = {
    appointments,
    describe,
    select: setSelected,
    zone: labels.zone,
  };
  const management = { move: setEdit, cancel: setCancel };
  const refresh = () =>
    cache.invalidateQueries({
      predicate: ({ queryKey }) =>
        queryKey[0] === "overview" ||
        queryKey[0] === "appointments" ||
        (queryKey[0] === "list" && queryKey[1] === "/appointments") ||
        queryKey[0] === "availability" ||
        queryKey[0] === "references",
    });
  const saved = async (value: Appointment) => {
    setSelected((previous) => (previous?.id === value.id ? value : previous));
    await refresh();
  };
  const lastDay = week.days[6];
  const weekLabel = `${week.start.toFormat(week.start.year !== lastDay.year ? "d LLL yyyy" : "d LLL")} – ${lastDay.toFormat("d LLL yyyy")}`;
  const empty = (
    <div className="schedule-empty">
      <CalendarDays size={22} aria-hidden="true" />
      <strong>
        {filters.size
          ? "No matching appointments"
          : paginated
            ? "No appointments here"
            : "No appointments this week"}
      </strong>
      {filters.size ? (
        <button
          onClick={() => {
            setProvider("");
            setStatus("");
            list.resetPage();
          }}
        >
          Clear filters
        </button>
      ) : demo ? (
        <Link to="/demo/chat">Book through customer chat</Link>
      ) : (
        <button onClick={() => setEdit("new")}>New appointment</button>
      )}
    </div>
  );

  return (
    <div className="appointments-page">
      <PageHeader
        title="Appointments"
        description="Manage your schedule and bookings."
        action={
          <AddButton onClick={() => setEdit("new")}>New appointment</AddButton>
        }
      />
      <div
        className="schedule-summary"
        aria-label="Workspace appointment totals"
        aria-busy={summary.isPending}
      >
        {metrics.map(({ key, label, icon: Icon }) => (
          <div className="schedule-metric" key={key}>
            <span className="schedule-metric-icon">
              <Icon size={19} aria-hidden="true" />
            </span>
            <div>
              <span>{label}</span>
              <strong>
                {summary.data?.[key] ?? (summary.isPending ? "…" : "—")}
              </strong>
            </div>
          </div>
        ))}
      </div>
      <ErrorNotice error={summary.error} />
      <section className="schedule-panel" aria-label="Appointment schedule">
        <div className="schedule-controls">
          <div
            className="schedule-switch"
            role="group"
            aria-label="Appointment view"
          >
            {views.map(({ label, icon: Icon }) => (
              <button
                key={label}
                aria-pressed={view === label}
                onClick={() => setView(label)}
              >
                <Icon size={16} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <div className="schedule-filters">
            <select
              aria-label={`Filter by ${labels.provider}`}
              value={provider}
              onChange={(event) => {
                setProvider(event.target.value);
                list.resetPage();
              }}
            >
              <option value="">All {labels.provider}s</option>
              {refs.providers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                list.resetPage();
              }}
            >
              <option value="">All statuses</option>
              <option value="booked">Booked</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button
              className="icon-button"
              aria-label="Refresh appointments"
              title="Refresh appointments"
              disabled={busy}
              onClick={() => void refresh()}
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
        <div className="schedule-navigation">
          {paginated ? (
            <span className="schedule-week-title">
              Most recently created first
            </span>
          ) : (
            <>
              <div className="schedule-week-controls">
                <button onClick={() => setSelectedWeek(null)}>Today</button>
                <div>
                  <button
                    className="icon-button"
                    aria-label="Previous week"
                    disabled={invalidTimezone}
                    onClick={() =>
                      setSelectedWeek(
                        week.start.minus({ weeks: 1 }).toISODate(),
                      )
                    }
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label="Next week"
                    disabled={invalidTimezone}
                    onClick={() => setSelectedWeek(week.end.toISODate())}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
              <span className="schedule-week-title" role="status">
                {business.data && !invalidTimezone
                  ? weekLabel
                  : "Weekly schedule"}
              </span>
            </>
          )}
          <span className="schedule-zone">
            <Clock3 size={14} aria-hidden="true" /> {labels.zone}
          </span>
        </div>
        <div
          className={`schedule-content schedule-content-${view.toLowerCase()}`}
          aria-busy={loading && !error && !invalidTimezone}
        >
          <ErrorNotice
            error={
              error ||
              (invalidTimezone
                ? "The business timezone is missing or invalid."
                : null)
            }
          />
          {invalidTimezone || (!query.data && error) ? null : loading ? (
            <Loading />
          ) : view === "Calendar" ? (
            <WeekCalendar
              {...viewProps}
              days={week.days}
              empty={!appointments.length && empty}
            />
          ) : !appointments.length ? (
            empty
          ) : view === "Agenda" ? (
            <AppointmentAgenda {...viewProps} start={week.start} />
          ) : (
            <AppointmentList {...viewProps} {...management} labels={labels} />
          )}
        </div>
        {paginated && list.pagination}
      </section>
      {selectedRecord && (
        <AppointmentDetails
          appointment={selectedRecord}
          info={describe(selectedRecord)}
          labels={labels}
          zone={labels.zone}
          close={() => setSelected(null)}
          {...management}
        />
      )}
      {edit && (
        <AppointmentForm
          record={edit === "new" ? undefined : edit}
          close={() => setEdit(null)}
          onSaved={saved}
        />
      )}
      {cancel && (
        <Confirm
          title="Cancel this appointment?"
          close={() => setCancel(null)}
          action={async () => {
            const updated = await api<Appointment>(
              `/appointments/${cancel.id}/cancel`,
              json("POST"),
            );
            await saved(updated);
          }}
          label="Cancel appointment"
          danger
        >
          {formatTime(cancel.starts_at, labels.zone)}. This frees the time for
          another booking.
        </Confirm>
      )}
    </div>
  );
}
function AppointmentForm({
  record,
  close,
  onSaved,
}: {
  record?: Appointment;
  close: () => void;
  onSaved: (value: Appointment) => Promise<void>;
}) {
  const api = useWorkspaceApi();
  const refs = useReferences();
  const labels = useLabels();
  const [service, setService] = useState(record?.service_id || "");
  const [provider, setProvider] = useState(record?.provider_id || "");
  const [day, setDay] = useState(
    record
      ? DateTime.fromISO(record.starts_at).setZone(labels.zone).toISODate()!
      : today(labels.zone),
  );
  const [slot, setSlot] = useState("");
  const [customer, setCustomer] = useState(record?.customer_id || "");
  const [newCustomer, setNewCustomer] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const slots = useQuery({
    queryKey: ["availability", service, provider, day],
    queryFn: () =>
      api<Slot[]>(
        `/availability?${new URLSearchParams({ service_id: service, provider_id: provider, day })}`,
      ),
    enabled: !!service && !!provider && !!day,
    staleTime: 0,
  });
  const customerOptions = [...refs.customers];
  if (customer && !customerOptions.some((c) => c.id === customer))
    customerOptions.push({
      id: customer,
      name: "New contact",
      contact: null,
      created_at: "",
    });
  return (
    <Modal
      title={record ? "Reschedule appointment" : "New appointment"}
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!slot) return;
          setBusy(true);
          setError(undefined);
          try {
            const updated = await api<Appointment>(
              record ? `/appointments/${record.id}` : "/appointments",
              json(
                record ? "PATCH" : "POST",
                record
                  ? { starts_at: slot }
                  : {
                      customer_id: customer,
                      service_id: service,
                      provider_id: provider,
                      starts_at: slot,
                    },
              ),
            );
            await onSaved(updated);
            close();
          } catch (err) {
            setError(err);
            setSlot("");
            await slots.refetch();
          } finally {
            setBusy(false);
          }
        }}
      >
        <ErrorNotice error={refs.error} />
        {!record && (
          <>
            <Field label={labels.customer}>
              <select
                required
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
              >
                <option value="">Choose a {labels.customer}</option>
                {customerOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name || "Unnamed"} {c.contact ? `· ${c.contact}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <button type="button" onClick={() => setNewCustomer(true)}>
              + Add {labels.customer}
            </button>
          </>
        )}
        <div className="form-grid">
          <Field label="Service">
            <select
              required
              disabled={!!record}
              value={service}
              onChange={(e) => {
                setService(e.target.value);
                setProvider("");
                setSlot("");
              }}
            >
              <option value="">Choose a service</option>
              {refs.services
                .filter((s) => s.active || s.id === record?.service_id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={labels.provider}>
            <select
              required
              disabled={!!record || !service}
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value);
                setSlot("");
              }}
            >
              <option value="">Choose a {labels.provider}</option>
              {refs.providers
                .filter(
                  (p) =>
                    (p.active && p.service_ids.includes(service)) ||
                    p.id === record?.provider_id,
                )
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </Field>
        </div>
        <Field label={`Date · ${labels.zone}`}>
          <input
            required
            type="date"
            min={today(labels.zone)}
            max={
              DateTime.now()
                .setZone(labels.zone)
                .plus({ days: 90 })
                .toISODate()!
            }
            value={day}
            onChange={(e) => {
              setDay(e.target.value);
              setSlot("");
            }}
          />
        </Field>
        <fieldset>
          <legend>Available times</legend>
          {!service || !provider ? (
            <p className="quiet">
              Select a service and {labels.provider} first.
            </p>
          ) : slots.isPending ? (
            <Loading />
          ) : slots.error ? (
            <ErrorNotice error={slots.error} />
          ) : !slots.data?.length ? (
            <p className="quiet">No available times. Try another date.</p>
          ) : (
            <div className="slot-grid">
              {slots.data.map((s) => (
                <label
                  className={`slot ${slot === s.starts_at ? "selected" : ""}`}
                  key={s.starts_at}
                >
                  <input
                    type="radio"
                    required
                    name="slot"
                    value={s.starts_at}
                    checked={slot === s.starts_at}
                    onChange={() => setSlot(s.starts_at)}
                  />
                  {formatClock(s.starts_at, labels.zone)}
                </label>
              ))}
            </div>
          )}
        </fieldset>
        {record && (
          <p className="quiet small">
            Current booking: {formatTime(record.starts_at, labels.zone)}. Your
            existing slot stays reserved until the move succeeds.
          </p>
        )}
        <ErrorNotice error={error} />
        <div className="form-actions">
          <Submit
            busy={busy}
            disabled={!slot || (!record && !customer) || refs.loading}
          >
            {record ? "Confirm new time" : "Book appointment"}
          </Submit>
        </div>
      </form>
      {newCustomer && (
        <CustomerForm
          close={() => setNewCustomer(false)}
          onCreated={(c) => {
            setCustomer(c.id);
            setNewCustomer(false);
          }}
        />
      )}
    </Modal>
  );
}
export function CustomerForm({
  close,
  onCreated,
}: {
  close: () => void;
  onCreated?: (c: Customer) => void;
}) {
  const api = useWorkspaceApi();
  const cache = useQueryClient();
  const labels = useLabels();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  return (
    <Modal
      title={`Add ${labels.customer}`}
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setBusy(true);
          setError(undefined);
          try {
            const customer = await api<Customer>(
              "/customers",
              json("POST", {
                name: String(data.get("name")).trim() || null,
                contact: String(data.get("contact")).trim() || null,
              }),
            );
            await cache.invalidateQueries();
            if (onCreated) onCreated(customer);
            else close();
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Name">
          <input name="name" maxLength={200} required />
        </Field>
        <Field label="Phone or email">
          <input name="contact" maxLength={200} />
        </Field>
        <ErrorNotice error={error} />
        <div className="form-actions">
          <Submit busy={busy}>Add {labels.customer}</Submit>
        </div>
      </form>
    </Modal>
  );
}
