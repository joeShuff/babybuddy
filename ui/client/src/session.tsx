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
import {
  apiUrl,
  request,
  setCsrfToken,
  type Message,
  type Result,
} from "./api";
import { config } from "./config";
import { t } from "./i18n";
import { byPath, permission } from "./resources";
import type { Child, HomeLayout, Session, Timer } from "./types";

export interface Notice extends Message {
  actions?: { label: string; run: () => void }[];
}

interface Toast extends Notice {
  id: number;
}

/** An entry to save without filling in its form. */
export interface QuickEntry {
  /** The path of the kind of entry. */
  resource: string;
  /** The path of its form, if that is another one. */
  form?: string;
  /** Where the values come from: a child, a timer or an entry to repeat. */
  params: Record<string, string | number | undefined>;
  /** What is different. */
  data?: Record<string, string>;
  /** The timer that this ends. */
  timer?: Timer;
}

interface SessionContext {
  session: Session;
  toasts: Toast[];
  can: (permission: string) => boolean;
  /** The child that entries are for, unless something else is chosen. */
  child?: Child;
  setChild: (slug: string) => void;
  refresh: () => Promise<void>;
  notify: (messages: Notice[]) => void;
  dismiss: (id: number) => void;
  /** Take away all messages but errors. */
  clear: () => void;
  /** Tell that an entry was added, with ways to change or undo it. */
  announce: (result: Result, resource: string, timer?: Timer) => void;
  /** Save an entry, or open its form when something is missing. */
  log: (entry: QuickEntry) => Promise<void>;
  /** Whether an entry is being saved. */
  logging: boolean;
  /** Change the home page. */
  saveLayout: (layout: HomeLayout) => void;
}

const Context = createContext<SessionContext>(null!);

export const useSession = () => useContext(Context);

/** Fired to reload the data on the current page. */
export const REFRESH = "babybuddy:refresh";

const CHILD_KEY = "babybuddy:child";

/** How long messages stay, in milliseconds. Longer with something to press. */
const SHOW_MESSAGE = 5000;
const SHOW_ACTIONS = 12000;

let toastId = 0;

/** On the pages for people who are not signed in. */
const signedOut: Session | undefined = config.csrf
  ? {
      csrf: config.csrf,
      user: { name: "", is_staff: false },
      permissions: [],
      children: [],
      timers: [],
      layout: { order: [], show: [], hide: [] },
      refresh: null,
      version: "",
    }
  : undefined;
if (config.csrf) setCsrfToken(config.csrf);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(signedOut);
  const [failed, setFailed] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [slug, setSlug] = useState(() => localStorage.getItem(CHILD_KEY));
  const [logging, setLogging] = useState(false);
  const isLogging = useRef(false);
  const saving = useRef(Promise.resolve());
  const savedLayout = useRef<HomeLayout>(undefined);
  const navigate = useNavigate();

  const setChild = useCallback((value: string) => {
    localStorage.setItem(CHILD_KEY, value);
    setSlug(value);
  }, []);

  const dismiss = useCallback(
    (id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)),
    [],
  );

  const notify = useCallback(
    (messages: Notice[]) => {
      if (!messages.length) return;
      const added = messages.map((message) => ({ ...message, id: ++toastId }));
      // Only the last one, so that they never cover what is being pressed.
      setToasts(added);
      added
        .filter((toast) => toast.level !== "error")
        .forEach((toast) =>
          setTimeout(
            () => dismiss(toast.id),
            toast.actions?.length ? SHOW_ACTIONS : SHOW_MESSAGE,
          ),
        );
    },
    [dismiss],
  );

  const clear = useCallback(
    () => setToasts((all) => all.filter((toast) => toast.level === "error")),
    [],
  );

  const refresh = useCallback(async () => {
    if (signedOut) return;
    try {
      const result = await request(`${config.base}session/`);
      if (result.status !== 200) throw new Error();
      setCsrfToken(result.data.csrf);
      savedLayout.current = result.data.layout;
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

  const can = (permission: string) =>
    !!session?.permissions.includes(permission);

  const notifyError = (text = t("Something went wrong. Please try again.")) =>
    notify([{ level: "error", text }]);

  const undo = async (path: string, timer?: Timer) => {
    try {
      if (timer) {
        // Before the entry is deleted, so that the time is never lost.
        const body = new FormData();
        body.set("name", timer.label);
        body.set("start", timer.start);
        if (timer.child) body.set("child", String(timer.child.id));
        const result = await request(apiUrl("/timers/add/"), body);
        if (!result.redirect) throw new Error();
      }
      const result = await request(apiUrl(`${path}delete/`), new FormData());
      if (!result.redirect) throw new Error();
      notify([{ level: "success", text: t("Undone.") }]);
    } catch {
      notifyError();
    }
    window.dispatchEvent(new Event(REFRESH));
  };

  const announce = (result: Result, resource: string, timer?: Timer) => {
    const path = `/${resource}/${result.saved}/`;
    const model = byPath[resource];
    const actions: Notice["actions"] = [];
    if (result.saved && can(permission(model, "change"))) {
      actions.push({ label: t("Edit"), run: () => navigate(path) });
    }
    if (
      result.saved &&
      can(permission(model, "delete")) &&
      (!timer || can("core.add_timer"))
    ) {
      actions.push({ label: t("Undo"), run: () => undo(path, timer) });
    }
    notify(result.messages.map((message) => ({ ...message, actions })));
  };

  const log = async ({
    resource,
    form = resource,
    params,
    data = {},
    timer,
  }: QuickEntry) => {
    // State is too late for the second of two quick taps.
    if (isLogging.current) return;
    isLogging.current = true;
    setLogging(true);
    const query = new URLSearchParams();
    Object.entries(params).forEach(([name, value]) => {
      if (value !== undefined) query.set(name, String(value));
    });
    const body = new FormData();
    Object.entries(data).forEach(([name, value]) => body.set(name, value));
    try {
      const path = `/${form}/add/?${query}`;
      const result = await request(apiUrl(`${path}&quick=1`), body);
      if (result.redirect) {
        announce(result, resource, timer);
        window.dispatchEvent(new Event(REFRESH));
      } else if (result.errors) {
        navigate(path, { state: { errors: result.errors } });
      } else {
        notifyError(result.data.detail);
      }
    } catch {
      notifyError();
    } finally {
      isLogging.current = false;
      setLogging(false);
    }
  };

  const saveLayout = (layout: HomeLayout) => {
    setSession((old) => old && { ...old, layout });
    const body = new FormData();
    Object.entries(layout).forEach(([part, ids]: [string, string[]]) =>
      ids.forEach((id) => body.append(part, id)),
    );
    // One after the other, so that the last change is the one that is kept.
    saving.current = saving.current.then(async () => {
      try {
        const result = await request(`${config.base}layout/`, body);
        if (result.status !== 200) throw new Error();
        savedLayout.current = layout;
      } catch {
        notifyError();
        setSession((old) => old && { ...old, layout: savedLayout.current! });
      }
    });
  };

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
        clear,
        can,
        child:
          session.children.find((child) => child.slug === slug) ??
          session.children[0],
        setChild,
        announce,
        log,
        logging,
        saveLayout,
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
      result = await request(apiUrl(path));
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

/**
 * Submit a form to a page. Follows the redirect of a successful submission,
 * unless `onSuccess` is set.
 * Resolves to the result, to show any errors.
 */
export function useSubmit() {
  const { notify, refresh } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (
      path: string,
      body: FormData,
      onSuccess?: (redirect: string) => void,
      /** Shows the messages in another way. */
      onMessages: (result: Result) => void = (result) =>
        notify(result.messages),
    ): Promise<Result | undefined> => {
      setBusy(true);
      try {
        const result = await request(apiUrl(path), body);
        onMessages(result);
        if (result.redirect) {
          if (onSuccess) {
            onSuccess(result.redirect);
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
    [navigate, notify, refresh],
  );

  return { submit, busy };
}

/** Load a page from the server, e.g. to change the language. */
export function loadPage(path: string) {
  window.location.assign(config.base + path.replace(/^\//, ""));
}
