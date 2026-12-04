import {
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  Clock3,
  LayoutDashboard,
  MessagesSquare,
} from "lucide-react";
import { ErrorNotice, Loading } from "../ui";
import { ApiError } from "../transport";
import { demoChatSessionKey, storeCustomerSession } from "../customer/session";
import {
  contactUrl,
  demoApi,
  demoCode,
  demoErrorMessage,
  demoTransport,
  type DemoSession,
} from "./access";
import { DemoWorkspaceContext } from "./context";
import DemoRegistration from "./DemoRegistration";
import { useClock } from "./useClock";
import "./demoAccess.css";

const Showcase = lazy(() => import("../pages/Demo"));
const CustomerChat = lazy(() => import("../customer/CustomerChat"));
const Workspace = lazy(() =>
  import("../AdminApp").then((module) => ({ default: module.Workspace })),
);
const sessionQueryKey = ["demo-session"];

function AccessCard({ children }: { children: ReactNode }) {
  return (
    <div className="demo-access-page">
      <main className="demo-access-card">
        <Link to="/demo" className="demo-back">
          <ArrowLeft size={16} /> Showcase
        </Link>
        {children}
      </main>
    </div>
  );
}

function Indicator({ session }: { session: DemoSession }) {
  const now = useClock();
  const seconds = Math.max(
    0,
    Math.ceil((Date.parse(session.expires_at) - now) / 1000),
  );
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div className="demo-session-bar">
      <div className="demo-session-meter">
        <strong>Demo mode</strong>
        <span className="demo-time" title="Time remaining">
          <Clock3 size={14} />{" "}
          <span className="demo-visually-hidden">Time remaining </span>
          {time}
        </span>
        <span aria-live="polite">
          {session.messages_remaining} of {session.message_limit} AI turns left
        </span>
      </div>
      <nav aria-label="Switch demo experience">
        <NavLink to="/demo/chat">
          <MessagesSquare size={15} /> Chat
        </NavLink>
        <NavLink to="/demo/dashboard">
          <LayoutDashboard size={15} /> Dashboard
        </NavLink>
      </nav>
    </div>
  );
}

function ActiveWorkspace({
  session,
  refresh,
  onEnded,
}: {
  session: DemoSession;
  refresh: () => void;
  onEnded: () => void;
}) {
  const [cache] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );
  const [logoutError, setLogoutError] = useState<unknown>();
  const [ending, setEnding] = useState(false);
  const scope = useMemo(
    () => ({
      ...demoTransport,
      onError: (error: ApiError) => {
        if (error.status === 401 || demoCode(error) === "demo_disabled")
          refresh();
      },
    }),
    [refresh],
  );

  async function logout() {
    if (ending) return;
    setEnding(true);
    setLogoutError(undefined);
    try {
      await demoApi.logout();
      onEnded();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onEnded();
      else setLogoutError(failure);
    } finally {
      setEnding(false);
    }
  }

  return (
    <QueryClientProvider client={cache}>
      <DemoWorkspaceContext.Provider value={{ session, scope, refresh }}>
        <div className="demo-live">
          <Indicator session={session} />
          <ErrorNotice error={logoutError} />
          <Routes>
            <Route path="chat" element={<CustomerChat />} />
            <Route
              path="dashboard/*"
              element={<Workspace logout={() => void logout()} />}
            />
            <Route path="*" element={<Navigate to="/demo/chat" replace />} />
          </Routes>
        </div>
      </DemoWorkspaceContext.Provider>
    </QueryClientProvider>
  );
}

export default function DemoAccess() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const showcase = pathname === "/demo" || pathname === "/demo/";
  const [expiredAt, setExpiredAt] = useState<string>();
  const [endedId, setEndedId] = useState<string>();
  const [restart, setRestart] = useState(false);
  const shouldRefresh = ({
    state,
  }: {
    state: { data?: DemoSession; error: Error | null };
  }) =>
    !!state.data &&
    state.data.business_id !== endedId &&
    state.data.expires_at !== expiredAt &&
    Date.parse(state.data.expires_at) > Date.now() &&
    !(state.error instanceof ApiError && state.error.status === 401) &&
    demoCode(state.error) !== "demo_disabled";
  const { data, error, isPending, refetch } = useQuery({
    queryKey: sessionQueryKey,
    queryFn: ({ signal }) => demoApi.session(signal),
    staleTime: 0,
    retry: false,
    // Registration stays mounted while the visitor retrieves the code.
    refetchInterval: (query) =>
      !showcase && shouldRefresh(query) ? 15000 : false,
    refetchOnWindowFocus: shouldRefresh,
    refetchOnReconnect: shouldRefresh,
  });
  const expiresAt = data?.expires_at;
  const workspaceId = data?.business_id;
  const timeExpired =
    !!expiresAt &&
    (expiredAt === expiresAt || Date.parse(expiresAt) <= Date.now());
  const errorCode = demoCode(error);
  const unauthenticated = error instanceof ApiError && error.status === 401;
  const disabled = errorCode === "demo_disabled";
  const endedHere = !!endedId && endedId === workspaceId;
  const ended =
    timeExpired ||
    endedHere ||
    errorCode === "demo_session_expired" ||
    errorCode === "demo_session_revoked" ||
    (!!data && unauthenticated);
  const active = !ended && !disabled ? data : undefined;
  const refresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  useEffect(() => {
    if (!expiresAt || timeExpired) return;
    const timer = window.setTimeout(
      () => setExpiredAt(expiresAt),
      Math.max(0, Date.parse(expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt, timeExpired]);

  useEffect(() => {
    // Keep only the current workspace's chat token in this tab.
    try {
      const key = "assistly.demoWorkspace";
      const previous = sessionStorage.getItem(key);
      if (
        previous &&
        (ended ||
          disabled ||
          unauthenticated ||
          (workspaceId && previous !== workspaceId))
      ) {
        storeCustomerSession(null, demoChatSessionKey(previous));
        sessionStorage.removeItem(key);
      }
      if (active) sessionStorage.setItem(key, active.business_id);
    } catch {
      // The demo cookie can still authorize the dashboard when storage is unavailable.
    }
  }, [workspaceId, ended, disabled, unauthenticated, active]);

  if (showcase)
    return (
      <Showcase liveDemo={disabled ? false : active ? "resume" : "start"} />
    );

  if (isPending) return <Loading />;
  if (active)
    return (
      <ActiveWorkspace
        key={active.business_id}
        session={active}
        refresh={refresh}
        onEnded={() => {
          setEndedId(active.business_id);
          refresh();
        }}
      />
    );

  if (disabled || (error && !unauthenticated && !ended)) {
    return (
      <AccessCard>
        <h1>Live demo unavailable</h1>
        <p>{demoErrorMessage(error)}</p>
        {!disabled && <button onClick={refresh}>Try again</button>}
      </AccessCard>
    );
  }
  if (ended && !restart) {
    return (
      <AccessCard>
        <h1>
          {timeExpired || errorCode === "demo_session_expired"
            ? "Your demo time is up"
            : "Your demo session has ended"}
        </h1>
        <p>
          Thanks for trying Assistly. Want to see how it would work for your
          business?
        </p>
        <div className="demo-access-actions">
          <a className="button primary" href={contactUrl}>
            Contact Assistly
          </a>
          <button onClick={() => setRestart(true)}>Request demo access</button>
        </div>
      </AccessCard>
    );
  }
  return (
    <AccessCard>
      <DemoRegistration
        onVerified={async () => {
          let session: DemoSession;
          try {
            session = await demoApi.session();
          } catch {
            return false;
          }
          if (Date.parse(session.expires_at) <= Date.now()) return false;
          cache.setQueryData(sessionQueryKey, session);
          setRestart(false);
          navigate(
            pathname.startsWith("/demo/dashboard") ? pathname : "/demo/chat",
            { replace: true },
          );
          return true;
        }}
      />
    </AccessCard>
  );
}
