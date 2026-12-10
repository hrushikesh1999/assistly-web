import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DateTime } from "luxon";
import {
  ChevronDown,
  File,
  FileCode2,
  FileText,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { json } from "../api";
import { useWorkspaceApi } from "../workspaceApi";
import { useDemoWorkspace } from "../demo/context";
import { useLabels } from "../data";
import type { FAQ, KnowledgeDocument, SearchResult } from "../types";
import {
  AddButton,
  Badge,
  Confirm,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  Notice,
  PageHeader,
  Submit,
  usePage,
} from "../ui";
import "./knowledge.css";

function FAQCard({
  faq,
  edit,
  remove,
}: {
  faq: FAQ;
  edit: () => void;
  remove: () => void;
}) {
  return (
    <article className="knowledge-faq">
      <details>
        <summary>
          <ChevronDown size={17} aria-hidden="true" />
          <span>{faq.question}</span>
        </summary>
        <p>{faq.answer}</p>
      </details>
      <div className="knowledge-faq-actions">
        <button
          className="icon-button"
          title="Edit FAQ"
          aria-label={`Edit FAQ: ${faq.question}`}
          onClick={edit}
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
        <button
          className="icon-button text-danger"
          title="Delete FAQ"
          aria-label={`Delete FAQ: ${faq.question}`}
          onClick={remove}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

function DocumentCard({
  row,
  zone,
  remove,
}: {
  row: KnowledgeDocument;
  zone: string;
  remove: () => void;
}) {
  const extension = /\.([^.]+)$/.exec(row.name)?.[1].toLowerCase();
  const added = DateTime.fromISO(row.created_at).setZone(zone);
  const format =
    extension === "pdf"
      ? { icon: FileText, label: "PDF" }
      : extension === "md"
        ? { icon: FileCode2, label: "Markdown" }
        : { icon: File, label: extension === "txt" ? "Text file" : "Document" };
  const tone =
    row.status === "ready"
      ? "green"
      : ["pending", "processing", "indexing"].includes(row.status)
        ? "amber"
        : "gray";
  return (
    <article className="knowledge-document">
      <div className="knowledge-document-top">
        <span className="knowledge-icon">
          <format.icon size={19} aria-hidden="true" />
        </span>
        {row.status && <Badge tone={tone}>{row.status}</Badge>}
      </div>
      <h3 title={row.name}>{row.name}</h3>
      <p>
        {format.label}
        {added.isValid && (
          <>
            {" "}
            ·{" "}
            <time dateTime={row.created_at}>
              {added.toFormat("d LLL yyyy")}
            </time>
          </>
        )}
      </p>
      <footer>
        <button
          className="text-danger"
          aria-label={`Delete ${row.name}`}
          onClick={remove}
        >
          <Trash2 size={14} aria-hidden="true" /> Delete
        </button>
      </footer>
    </article>
  );
}

export default function Knowledge() {
  const api = useWorkspaceApi();
  const demo = useDemoWorkspace();
  const { zone } = useLabels();
  const [tab, setTab] = useState("faqs");
  const [edit, setEdit] = useState<FAQ | "new" | null>(null);
  const [remove, setRemove] = useState<FAQ | KnowledgeDocument | null>(null);
  const showingFAQ = tab === "faqs";
  const query = usePage<FAQ | KnowledgeDocument>(
    `/knowledge/${showingFAQ ? "faqs" : "documents"}`,
    { enabled: tab !== "search" },
  );
  const cache = useQueryClient();
  return (
    <div className="knowledge-page workspace-scroll-page">
      <PageHeader
        title="Knowledge"
        description="Manage the FAQs and documents your assistant uses to answer questions."
        action={
          showingFAQ ? (
            <AddButton onClick={() => setEdit("new")}>Add FAQ</AddButton>
          ) : undefined
        }
      />
      <div className="tabs" role="group" aria-label="Knowledge view">
        <button
          className={showingFAQ ? "active" : ""}
          aria-pressed={showingFAQ}
          onClick={() => setTab("faqs")}
        >
          FAQs
        </button>
        <button
          className={tab === "documents" ? "active" : ""}
          aria-pressed={tab === "documents"}
          onClick={() => setTab("documents")}
        >
          Documents
        </button>
        {!demo && (
          <button
            className={tab === "search" ? "active" : ""}
            aria-pressed={tab === "search"}
            onClick={() => setTab("search")}
          >
            <Search size={15} aria-hidden="true" /> Test search
          </button>
        )}
      </div>
      {tab === "search" ? (
        <SearchKnowledge />
      ) : (
        <section
          className="knowledge-library"
          aria-label={
            showingFAQ ? "Frequently asked questions" : "Your documents"
          }
        >
          <div
            key={tab}
            className="workspace-scroll-body knowledge-library-body"
            role="region"
            aria-label={showingFAQ ? "FAQ list" : "Document library"}
            tabIndex={0}
          >
            {!showingFAQ && !demo && <UploadDocument />}
            <ErrorNotice error={query.error} />
            {query.isPending ? (
              <Loading />
            ) : query.data?.length ? (
              <div
                className={
                  showingFAQ ? "knowledge-faq-list" : "knowledge-document-grid"
                }
              >
                {query.data.map((row) =>
                  "question" in row ? (
                    <FAQCard
                      key={row.id}
                      faq={row}
                      edit={() => setEdit(row)}
                      remove={() => setRemove(row)}
                    />
                  ) : (
                    <DocumentCard
                      key={row.id}
                      row={row}
                      zone={zone}
                      remove={() => setRemove(row)}
                    />
                  ),
                )}
              </div>
            ) : (
              !query.error && (
                <div className="knowledge-empty">
                  <Empty>
                    {showingFAQ
                      ? "Add an FAQ to help your assistant answer common questions."
                      : demo
                        ? "There are no documents in this workspace."
                        : "Upload a document to add it to your assistant’s knowledge."}
                  </Empty>
                </div>
              )
            )}
          </div>
          {query.pagination}
        </section>
      )}
      {edit && (
        <FAQForm
          record={edit === "new" ? undefined : edit}
          close={() => setEdit(null)}
        />
      )}
      {remove && (
        <Confirm
          title={`Delete ${"question" in remove ? "FAQ" : "document"}?`}
          close={() => setRemove(null)}
          danger
          label="Delete"
          action={async () => {
            await api(
              `/knowledge/${"question" in remove ? "faqs" : "documents"}/${remove.id}`,
              json("DELETE"),
            );
            await cache.invalidateQueries();
          }}
        >
          This content will no longer be available to your assistant.
        </Confirm>
      )}
    </div>
  );
}
function FAQForm({ record, close }: { record?: FAQ; close: () => void }) {
  const api = useWorkspaceApi();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  return (
    <Modal
      title={record ? "Edit FAQ" : "Add FAQ"}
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
              `/knowledge/faqs${record ? `/${record.id}` : ""}`,
              json(record ? "PUT" : "POST", {
                question: data.get("question"),
                answer: data.get("answer"),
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
        <Field label="Question">
          <textarea
            name="question"
            required
            maxLength={2000}
            rows={2}
            defaultValue={record?.question}
          />
        </Field>
        <Field label="Answer">
          <textarea
            name="answer"
            required
            maxLength={10000}
            rows={6}
            defaultValue={record?.answer}
          />
        </Field>
        <ErrorNotice error={error} />
        <Submit busy={busy} />
      </form>
    </Modal>
  );
}
function UploadDocument() {
  const api = useWorkspaceApi();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  return (
    <section className="knowledge-upload">
      <span className="knowledge-icon">
        <Upload size={21} aria-hidden="true" />
      </span>
      <div>
        <h2>Add a document</h2>
        <p className="quiet small">
          UTF-8 TXT, Markdown or text PDFs. Up to 5 MB, 100 pages and 200,000
          characters. Scanned PDFs need OCR.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            const file = data.get("file") as File;
            setError(undefined);
            setSaved(false);
            if (!file?.size) {
              setError(new Error("Choose a non-empty file."));
              return;
            }
            if (file.size > 5 * 1024 * 1024) {
              setError(new Error("Choose a file smaller than 5 MB."));
              return;
            }
            setBusy(true);
            try {
              await api("/knowledge/documents", { method: "POST", body: data });
              await cache.invalidateQueries();
              setSaved(true);
              form.reset();
            } catch (err) {
              setError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="knowledge-input-row">
            <input
              aria-label="Document file"
              name="file"
              type="file"
              accept=".txt,.md,.pdf"
              required
              disabled={busy}
            />
            <Submit busy={busy}>Upload document</Submit>
          </div>
        </form>
        {busy && (
          <Notice kind="info">
            Processing and indexing your document. It will appear when complete.
            If the connection is lost, refresh the list before uploading again.
          </Notice>
        )}
        <ErrorNotice error={error} />
        {saved && (
          <Notice kind="success">Document ready for your assistant.</Notice>
        )}
      </div>
    </section>
  );
}
function SearchKnowledge() {
  const api = useWorkspaceApi();
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  return (
    <section className="knowledge-search">
      <div className="knowledge-search-form">
        <span className="knowledge-icon">
          <Search size={20} aria-hidden="true" />
        </span>
        <div>
          <h2>Search your knowledge</h2>
          <p>See which FAQs and document passages your assistant can find.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              setBusy(true);
              setError(undefined);
              setResults(null);
              try {
                setResults(
                  await api<SearchResult[]>(
                    `/knowledge/search?query=${encodeURIComponent(String(data.get("query")))}`,
                  ),
                );
              } catch (err) {
                setError(err);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label htmlFor="knowledge-query">Search question</label>
            <div className="knowledge-input-row">
              <input
                id="knowledge-query"
                name="query"
                type="search"
                required
                maxLength={2000}
                placeholder="Enter a customer question"
              />
              <Submit busy={busy}>Search knowledge</Submit>
            </div>
          </form>
        </div>
      </div>
      <div
        className="knowledge-results workspace-scroll-body"
        role="region"
        aria-label="Knowledge search results"
        tabIndex={0}
        aria-live="polite"
        aria-busy={busy}
      >
        <ErrorNotice error={error} />
        {busy ? (
          <Loading />
        ) : results?.length ? (
          <>
            <h3>
              {results.length} {results.length === 1 ? "result" : "results"}
            </h3>
            {results.map((result, index) => (
              <article
                className="knowledge-result"
                key={result.chunk_id || result.id || index}
              >
                <div className="knowledge-result-source">
                  <FileText size={15} aria-hidden="true" />
                  {result.source === "faq" ? "FAQ" : result.source}
                </div>
                <p>{result.content}</p>
              </article>
            ))}
          </>
        ) : (
          !error && (
            <div className="knowledge-empty">
              <Empty>
                {results
                  ? "No matching knowledge found. Try different wording."
                  : "Search to see matching answers and passages here."}
              </Empty>
            </div>
          )
        )}
      </div>
    </section>
  );
}
