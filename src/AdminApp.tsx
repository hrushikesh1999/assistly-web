import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarDays,
  MessagesSquare,
  Users,
  BookOpen,
  Settings2,
  FlaskConical,
  Layers3,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  ArrowRight,
} from "lucide-react";
import { adminToken, api, CHAT_KEY, json, setAdminToken } from "./api";
import { useBusiness, useLabels } from "./data";
import { ErrorNotice, Field, Loading, Notice, Submit } from "./ui";
import { useDemoWorkspace } from "./demo/context";
const BusinessPage = lazy(() => import("./pages/Business"));
const Catalogue = lazy(() => import("./pages/Catalogue"));
const Overview = lazy(() => import("./pages/Overview"));
const Appointments = lazy(() => import("./pages/Appointments"));
const Contacts = lazy(() => import("./pages/Contacts"));
const Knowledge = lazy(() => import("./pages/Knowledge"));
const Conversations = lazy(() => import("./pages/Conversations"));
const TestChat = lazy(() => import("./pages/TestChat"));

const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username."),
  password: z.string().min(1, "Enter your password."),
});
function Login({
  onLogin,
  expired,
}: {
  onLogin: () => void;
  expired: boolean;
}) {
  const [error, setError] = useState<unknown>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });
  return (
    <div className="login-page">
      <section className="login-story">
        <div className="brand">
          assistly<span className="brand-dot">.</span>
        </div>
        <div>
          <h1>
            Your business,
            <br />
            in good order.
          </h1>
          <p>
            Manage appointments, keep your team’s availability up to date, and
            follow every customer conversation.
          </p>
        </div>
        <small>The Assistly workspace</small>
      </section>
      <section className="login-form">
        <div className="login-box">
          <h2>Welcome back</h2>
          <p>Sign in to your business workspace.</p>
          {expired && (
            <Notice kind="info">
              Your session ended. Sign in again to continue.
            </Notice>
          )}
          <form
            onSubmit={handleSubmit(async (values) => {
              setError(undefined);
              try {
                const result = await api<{ access_token: string }>(
                  "/auth/login",
                  json("POST", values),
                  "public",
                );
                setAdminToken(result.access_token);
                onLogin();
              } catch (e) {
                setError(e);
              }
            })}
          >
            <Field label="Username">
              <input
                autoComplete="username"
                autoFocus
                {...register("username")}
              />
              {errors.username && (
                <small className="field-error">{errors.username.message}</small>
              )}
            </Field>
            <Field label="Password">
              <input
                type="password"
                autoComplete="current-password"
                {...register("password")}
              />
              {errors.password && (
                <small className="field-error">{errors.password.message}</small>
              )}
            </Field>
            <ErrorNotice error={error} />
            <Submit busy={isSubmitting}>
              Sign in <ArrowRight size={17} />
            </Submit>
          </form>
          <p className="quiet small">
            Use the administrator credentials configured for your business.
          </p>
        </div>
      </section>
    </div>
  );
}
export default function AdminApp() {
  const [authenticated, setAuthenticated] = useState(!!adminToken());
  const [expired, setExpired] = useState(false);
  const cache = useQueryClient();
  useEffect(() => {
    const end = () => {
      setAuthenticated(false);
      setExpired(true);
      sessionStorage.removeItem(CHAT_KEY);
      cache.clear();
    };
    window.addEventListener("assistly:expired", end);
    return () => window.removeEventListener("assistly:expired", end);
  }, [cache]);
  if (!authenticated)
    return (
      <Login
        expired={expired}
        onLogin={() => {
          setAuthenticated(true);
          setExpired(false);
        }}
      />
    );
  return (
    <Suspense fallback={<Loading />}>
      <Workspace
        logout={() => {
          setAdminToken(null);
          sessionStorage.removeItem(CHAT_KEY);
          cache.clear();
          setAuthenticated(false);
          setExpired(false);
        }}
      />
    </Suspense>
  );
}
export function Workspace({ logout }: { logout: () => void }) {
  const demo = useDemoWorkspace();
  const base = demo ? "/demo/dashboard" : "";
  const business = useBusiness();
  const labels = useLabels();
  const [mobile, setMobile] = useState(false);
  const sidebar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const account = demo ? "Demo visitor" : "Administrator";
  const logoutLabel = demo ? "End demo" : "Sign out";
  const links = [
    ["/overview", LayoutDashboard, "Overview"],
    ["/appointments", CalendarDays, "Appointments"],
    ["/conversations", MessagesSquare, "Conversations"],
    ["/contacts", Users, `${labels.customer}s & leads`],
    ["/catalogue", Layers3, "Services & team"],
    ["/knowledge", BookOpen, "Knowledge"],
    ["/test-chat", FlaskConical, "Test chat"],
    ["/business", Settings2, "Business settings"],
  ] as const;
  useEffect(() => {
    if (!mobile) return;
    const trigger = menuButton.current;
    const focusable = () =>
      Array.from(
        sidebar.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled])",
        ) || [],
      ).filter((element) => element.getClientRects().length > 0);
    focusable()[0]?.focus();
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobile(false);
      if (e.key === "Tab") {
        const items = focusable();
        const first = items[0];
        const last = items.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", listener);
    return () => {
      window.removeEventListener("keydown", listener);
      trigger?.focus();
    };
  }, [mobile]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 901px)");
    const changed = () => {
      if (desktop.matches) setMobile(false);
    };
    desktop.addEventListener("change", changed);
    return () => desktop.removeEventListener("change", changed);
  }, []);
  return (
    <div className="workspace">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {mobile && (
        <button
          className="nav-backdrop"
          tabIndex={-1}
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        ref={sidebar}
        id="workspace-navigation"
        className={`sidebar ${mobile ? "open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-brand">
          <div className="brand">
            assistly<span className="brand-dot">.</span>
          </div>
          <button
            className="icon-button mobile-only"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <div className="business-chip">
          <div className="business-avatar">
            {business.data?.name.slice(0, 1) || "B"}
          </div>
          <div>
            <strong>{business.data?.name || "Your business"}</strong>
            <small>Business workspace</small>
          </div>
        </div>
        <div className="nav-label">MANAGE</div>
        <nav aria-label="Workspace">
          {links
            .filter(([path]) => !demo || path !== "/test-chat")
            .map(([path, Icon, title]) => (
              <NavLink
                key={path}
                to={base + path}
                className={({ isActive }) =>
                  `${isActive ? "active" : ""} ${path === "/test-chat" ? "nav-group-separator" : ""}`
                }
                onClick={() => setMobile(false)}
              >
                <Icon size={19} />
                <span>{title}</span>
              </NavLink>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="admin-avatar" aria-hidden="true">
            {account[0]}
          </span>
          <div className="sidebar-account">
            <strong>{account}</strong>
            <small title={labels.zone}>{labels.zone}</small>
          </div>
          <button
            className="icon-button logout"
            aria-label={logoutLabel}
            title={logoutLabel}
            onClick={logout}
          >
            <LogOut size={17} aria-hidden="true" />
          </button>
        </div>
      </aside>
      <div className="workspace-main" inert={mobile}>
        <header className="workspace-mobile-header">
          <button
            ref={menuButton}
            className="icon-button"
            aria-label="Open navigation"
            aria-controls="workspace-navigation"
            aria-expanded={mobile}
            onClick={() => setMobile(true)}
          >
            <Menu size={21} aria-hidden="true" />
          </button>
          <span className="brand">
            assistly<span className="brand-dot">.</span>
          </span>
        </header>
        <main id="main">
          <ErrorNotice error={business.error} />
          <Routes>
            <Route path="/overview" element={<Overview />} />
            <Route path="/appointments" element={<Appointments />} />
            <Route path="/business" element={<BusinessPage />} />
            <Route path="/catalogue" element={<Catalogue />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/knowledge" element={<Knowledge />} />
            <Route path="/conversations" element={<Conversations />} />
            {!demo && <Route path="/test-chat" element={<TestChat />} />}
            <Route
              path="*"
              element={<Navigate replace to={base + "/overview"} />}
            />
          </Routes>
        </main>
      </div>
    </div>
  );
}
