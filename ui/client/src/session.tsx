import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router";
import { request, type Message, type Result } from "./api";
import { config } from "./config";
import { t } from "./i18n";
import type { Session } from "./types";

interface Toast extends Message {
  id: number;
}

interface SessionContext {
  session: Session;
  toasts: Toast[];
  can: (permission: string) => boolean;
  notify: (messages: Message[]) => void;
  dismiss: (id: number) => void;
}

const Context = createContext<SessionContext>(null!);

export const useSession = () => useContext(Context);

/** Fired to reload the data on the current page. */
export const REFRESH = "babybuddy:refresh";

let toastId = 0;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>();
  const [failed, setFailed] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback(
    (id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)),
    [],
  );

  const notify = useCallback(
    (messages: Message[]) => {
      const added = messages.map((message) => ({ ...message, id: ++toastId }));
      setToasts((all) => [...all, ...added]);
      added
        .filter((toast) => toast.level !== "error")
        .forEach((toast) => setTimeout(() => dismiss(toast.id), 6000));
    },
    [dismiss],
  );

  const refresh = useCallback(async () => {
    try {
      const result = await request(`${config.base}session/`);
      if (result.status !== 200) throw new Error();
      setSession(result.data);
      setFailed(false);
      notify(result.messages);
    } catch {
      setFailed(true);
    }
  }, [notify]);

  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener(REFRESH, refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener(REFRESH, refresh);
    };
  }, [refresh]);

  if (!session) {
    return failed ? (
      <div className="state">
        <p>{t("Baby Buddy could not be reached.")}</p>
        <button className="button" onClick={refresh}>
          {t("Try again")}
        </button>
      </div>
    ) : (
      <div className="state">
        <span className="spinner" />
      </div>
    );
  }

  return (
    <Context.Provider
      value={{
        session,
        toasts,
        notify,
        dismiss,
        can: (permission) => session.permissions.includes(permission),
      }}
    >
      {children}
    </Context.Provider>
  );
}

export interface Loaded<T> {
  data?: T;
  /** The HTTP status if the page could not be loaded, or 0 when offline. */
  error?: number;
  reload: () => Promise<void>;
}

/**
 * Load the data for a page, and load it again when the page is refreshed.
 */
export function useData<T = any>(path: string): Loaded<T> {
  const [state, setState] = useState<{
    path?: string;
    data?: T;
    error?: number;
  }>({});
  const navigate = useNavigate();
  const { notify } = useSession();
  const latest = useRef(path);
  latest.current = path;

  const reload = useCallback(async () => {
    let result: Result;
    try {
      result = await request(config.api + path.replace(/^\//, ""));
    } catch {
      // Keep showing what was loaded before when the connection drops.
      setState((old) =>
        old.path === path && old.data ? old : { path, error: 0 },
      );
      return;
    }
    if (latest.current !== path) return;
    notify(result.messages);
    if (result.redirect) {
      navigate(result.redirect, { replace: true });
    } else if (result.status === 200) {
      setState({ path, data: result.data });
    } else if (result.status !== 401) {
      setState({ path, error: result.status });
    }
  }, [path, notify, navigate]);

  useEffect(() => {
    reload();
    window.addEventListener(REFRESH, reload);
    return () => window.removeEventListener(REFRESH, reload);
  }, [reload]);

  return state.path === path
    ? { data: state.data, error: state.error, reload }
    : { reload };
}
