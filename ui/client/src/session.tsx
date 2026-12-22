import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { request, setCsrfToken, type Message, type Result } from "./api";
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
  refresh: () => Promise<void>;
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
      const result = await request("/session/");
      if (result.status !== 200) throw new Error();
      setCsrfToken(result.data.csrf);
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
    return () => window.removeEventListener("focus", refresh);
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
        refresh,
        notify,
        dismiss,
        can: (permission) => !!session.permissions?.includes(permission),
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

function useResultHandler() {
  const { notify } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const current = useRef(location);
  current.current = location;

  return useCallback(
    (result: Result) => {
      notify(result.messages);
      if (result.status === 401) {
        const { pathname, search } = current.current;
        navigate(`/login/?next=${encodeURIComponent(pathname + search)}`, {
          replace: true,
        });
      }
    },
    [navigate, notify],
  );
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
  const handleResult = useResultHandler();
  const latest = useRef(path);
  latest.current = path;

  const reload = useCallback(async () => {
    let result: Result;
    try {
      result = await request(path);
    } catch {
      // Keep showing what was loaded before when the connection drops.
      setState((old) =>
        old.path === path && old.data ? old : { path, error: 0 },
      );
      return;
    }
    if (latest.current !== path) return;
    handleResult(result);
    if (result.redirect) {
      navigate(result.redirect, { replace: true });
    } else if (result.status === 200) {
      setState({ path, data: result.data });
    } else if (result.status !== 401) {
      setState({ path, error: result.status });
    }
  }, [path, handleResult, navigate]);

  useEffect(() => {
    reload();
    window.addEventListener(REFRESH, reload);
    return () => window.removeEventListener(REFRESH, reload);
  }, [reload]);

  return state.path === path
    ? { data: state.data, error: state.error, reload }
    : { reload };
}

/**
 * Submit a form to a page. Follows the redirect of a successful submission,
 * unless `onSuccess` is set. Resolves to the result, to show any errors.
 */
export function useSubmit() {
  const { notify, refresh } = useSession();
  const navigate = useNavigate();
  const handleResult = useResultHandler();
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (
      path: string,
      body = new FormData(),
      onSuccess?: (result: Result) => void,
    ): Promise<Result | undefined> => {
      setBusy(true);
      try {
        const result = await request(path, body);
        handleResult(result);
        if (result.redirect) {
          if (onSuccess) {
            onSuccess(result);
          } else {
            await refresh();
            navigate(result.redirect);
          }
        } else if (result.status === 403) {
          notify([
            {
              level: "error",
              text: result.data.detail || t("Permission Denied"),
            },
          ]);
        } else if (result.status === 429) {
          notify([
            {
              level: "error",
              text: t(
                "Account locked: too many login attempts. Please try again later.",
              ),
            },
          ]);
        } else if (!result.errors && result.status !== 401) {
          throw new Error();
        }
        return result;
      } catch {
        notify([
          {
            level: "error",
            text: t("Something went wrong. Please try again."),
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [handleResult, navigate, notify, refresh],
  );

  return { submit, busy };
}

/** Load a page from the server, e.g. to change the language. */
export function loadPage(path: string) {
  window.location.assign(config.base + path.replace(/^\//, ""));
}
