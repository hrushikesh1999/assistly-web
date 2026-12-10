import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Mail, Phone, UserRound } from "lucide-react";
import { allPages, json } from "../api";
import { useWorkspaceApi } from "../workspaceApi";
import { useLabels } from "../data";
import { formatTime } from "../time";
import type { Customer, Lead } from "../types";
import {
  AddButton,
  Badge,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageHeader,
  Submit,
  usePage,
} from "../ui";
import { CustomerForm } from "./Appointments";
import "./contacts.css";

const capitalize = (text: string) =>
  text.charAt(0).toLocaleUpperCase() + text.slice(1);

function useContactReferences(enabled = true) {
  const api = useWorkspaceApi();
  return useQuery({
    queryKey: ["references", "customers"],
    queryFn: () => allPages<Customer>("/customers", api),
    enabled,
  });
}

function Identity({
  customer,
  fallback,
}: {
  customer?: Customer;
  fallback: string;
}) {
  const name = customer?.name?.trim();
  const words = name?.split(/\s+/) ?? [];
  const initials = [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map((word) => Array.from(word ?? "")[0])
    .join("")
    .toLocaleUpperCase();
  return (
    <div className="contacts-identity">
      <span className="contacts-avatar" aria-hidden="true">
        {initials || <UserRound size={17} />}
      </span>
      <strong>{name || fallback}</strong>
    </div>
  );
}

function ContactLink({ contact }: { contact?: string | null }) {
  const value = contact?.trim();
  if (!value)
    return <span className="contacts-missing">No contact details</span>;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    const email = encodeURIComponent(value).replace("%40", "@");
    return (
      <a href={`mailto:${email}`}>
        <Mail size={15} aria-hidden="true" />
        <span>{value}</span>
      </a>
    );
  }
  const number = value.replace(/[\s().-]/g, "");
  if (/^\+?\d{7,15}$/.test(number)) {
    return (
      <a href={`tel:${number}`}>
        <Phone size={15} aria-hidden="true" />
        <span>{value}</span>
      </a>
    );
  }
  return <span>{value}</span>;
}

const statusTones: Record<Lead["status"], string> = {
  new: "amber",
  contacted: "gray",
  qualified: "green",
  closed: "gray",
};

function LeadCard({
  lead,
  customer,
  fallback,
}: {
  lead: Lead;
  customer?: Customer;
  fallback: string;
}) {
  const api = useWorkspaceApi();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  return (
    <article className="contacts-lead">
      <div className="contacts-lead-top">
        <Identity customer={customer} fallback={fallback} />
        <Badge tone={statusTones[lead.status]}>{lead.status}</Badge>
      </div>
      <div className="contacts-link">
        <ContactLink contact={customer?.contact} />
      </div>
      <div className="contacts-enquiry">
        <strong>Interested in</strong>
        <p>{lead.interest?.trim() || "No enquiry details"}</p>
      </div>
      <div className="contacts-lead-footer">
        <label htmlFor={`lead-status-${lead.id}`}>Update status</label>
        <select
          id={`lead-status-${lead.id}`}
          value={lead.status}
          disabled={busy}
          onChange={async (event) => {
            const status = event.target.value;
            setBusy(true);
            setError(undefined);
            try {
              await api(`/leads/${lead.id}`, json("PATCH", { status }));
              await cache.invalidateQueries({ queryKey: ["list", "/leads"] });
            } catch (err) {
              setError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          {(Object.keys(statusTones) as Lead["status"][]).map((status) => (
            <option key={status} value={status}>
              {capitalize(status)}
            </option>
          ))}
        </select>
      </div>
      <ErrorNotice error={error} />
    </article>
  );
}

export default function Contacts() {
  const labels = useLabels();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "leads" ? "leads" : "customers";
  const setTab = (value: "customers" | "leads") =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value === "leads") next.set("tab", "leads");
        else next.delete("tab");
        return next;
      },
      { replace: true },
    );
  const [add, setAdd] = useState(false);
  const showingCustomers = tab === "customers";
  const customers = useContactReferences(!showingCustomers);
  const query = usePage<Customer | Lead>(`/${tab}`);
  const customerById = new Map(
    customers.data?.map((customer) => [customer.id, customer]),
  );
  const plural = `${labels.customer}s`;
  const fallback = `Unnamed ${labels.customer}`;
  const loading = query.isPending || (!showingCustomers && customers.isPending);
  const error = query.error || (!showingCustomers && customers.error);
  return (
    <div className="contacts-page workspace-scroll-page">
      <PageHeader
        title={`${capitalize(plural)} & Leads`}
        description="Manage contact details and follow up on leads."
        action={
          <AddButton onClick={() => setAdd(true)}>
            Add {showingCustomers ? labels.customer : "lead"}
          </AddButton>
        }
      />
      <div className="tabs" role="group" aria-label="Contact view">
        <button
          className={showingCustomers ? "active" : ""}
          aria-pressed={showingCustomers}
          onClick={() => setTab("customers")}
        >
          {capitalize(plural)}
        </button>
        <button
          className={!showingCustomers ? "active" : ""}
          aria-pressed={!showingCustomers}
          onClick={() => setTab("leads")}
        >
          Leads
        </button>
      </div>
      <section
        className="contacts-content"
        aria-labelledby="contacts-list-heading"
      >
        <h2 id="contacts-list-heading">
          {showingCustomers ? `Your ${plural}` : "Interested in what you offer"}
        </h2>
        <div
          key={tab}
          className="workspace-scroll-body"
          role="region"
          aria-label={showingCustomers ? "Contact directory" : "Lead list"}
          tabIndex={0}
        >
          <ErrorNotice error={error} />
          {loading ? (
            <Loading />
          ) : !query.data?.length ? (
            !query.error && (
              <div className="contacts-empty">
                <Empty>
                  <strong>No {showingCustomers ? plural : "leads"} yet.</strong>
                  <br />
                  {showingCustomers
                    ? `Add a ${labels.customer} to start your directory.`
                    : "Add a lead to track a customer enquiry."}
                </Empty>
              </div>
            )
          ) : showingCustomers ? (
            <ul className="contacts-directory">
              {query.data.map(
                (row) =>
                  !("interest" in row) && (
                    <li className="contacts-row" key={row.id}>
                      <Identity customer={row} fallback={fallback} />
                      <div className="contacts-link">
                        <ContactLink contact={row.contact} />
                      </div>
                      <span className="contacts-added">
                        <span>Added</span>{" "}
                        <time dateTime={row.created_at}>
                          {formatTime(row.created_at, labels.zone)}
                        </time>
                      </span>
                    </li>
                  ),
              )}
            </ul>
          ) : (
            <div className="contacts-lead-grid">
              {query.data.map(
                (row) =>
                  "interest" in row && (
                    <LeadCard
                      key={row.id}
                      lead={row}
                      customer={customerById.get(row.customer_id)}
                      fallback={fallback}
                    />
                  ),
              )}
            </div>
          )}
        </div>
        {query.pagination}
      </section>
      {add &&
        (showingCustomers ? (
          <CustomerForm close={() => setAdd(false)} />
        ) : (
          <LeadForm close={() => setAdd(false)} />
        ))}
    </div>
  );
}

function LeadForm({ close }: { close: () => void }) {
  const api = useWorkspaceApi();
  const customers = useContactReferences();
  const labels = useLabels();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  return (
    <Modal
      title="Add lead"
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
            await api(
              "/leads",
              json("POST", {
                customer_id: data.get("customer_id"),
                interest: data.get("interest"),
              }),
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
        <ErrorNotice error={customers.error} />
        <Field label={capitalize(labels.customer)}>
          <select name="customer_id" required>
            <option value="">Choose a {labels.customer}</option>
            {(customers.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name?.trim() ||
                  c.contact?.trim() ||
                  `Unnamed ${labels.customer}`}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Interested in">
          <textarea required name="interest" maxLength={4000} rows={4} />
        </Field>
        <ErrorNotice error={error} />
        <Submit busy={busy} disabled={customers.isPending}>
          Add lead
        </Submit>
      </form>
    </Modal>
  );
}
