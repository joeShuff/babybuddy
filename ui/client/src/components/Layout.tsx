import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  CirclePlus,
  History,
  LayoutDashboard,
  Menu,
  Milk,
  Plus,
  Repeat2,
  Timer as TimerIcon,
  X,
} from "lucide-react";
import { config } from "../config";
import { t } from "../i18n";
import { loadPage, useSession, useSubmit } from "../session";
import { navigation, permission, quickAdd, byPath } from "../resources";
import { ErrorBoundary, TypeIcon, Toasts } from "./ui";
import { Elapsed } from "./Elapsed";

/** A panel over the page. Closes on navigation, Escape and outside clicks. */
function Sheet({
  dialog,
  label,
  className = "",
  children,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const location = useLocation();
  useEffect(() => {
    dialog.current?.close();
  }, [dialog, location]);
  return (
    <dialog
      ref={dialog}
      className={`sheet ${className}`}
      aria-label={label}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="sheet-body">
        <div className="sheet-header">
          <h2>{label}</h2>
          <button
            className="icon-button"
            onClick={() => dialog.current?.close()}
            aria-label={t("Close")}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Start a timer right away, for a child when there is more than one. */
export function QuickTimers() {
  const { session, can } = useSession();
  const { submit, busy } = useSubmit();
  const children = session.children ?? [];
  if (!can("core.add_timer")) return null;

  const start = (child?: number) => {
    const body = new FormData();
    if (child) body.set("child", String(child));
    submit("/timers/add/quick/", body);
  };

  if (children.length < 2) {
    return (
      <button className="nav-item" disabled={busy} onClick={() => start()}>
        <TypeIcon type="timer" />
        {t("Quick Start Timer")}
      </button>
    );
  }
  return (
    <>
      <h3>{t("Quick Start Timer For…")}</h3>
      {children.map((child) => (
        <button
          key={child.id}
          className="nav-item"
          disabled={busy}
          onClick={() => start(child.id)}
        >
          <img className="avatar small" src={child.picture} alt="" />
          {child.name}
        </button>
      ))}
    </>
  );
}

function SwitchToClassic() {
  const { session } = useSession();
  const { pathname, search } = useLocation();
  return (
    <form method="post" action={`${config.base}switch/`}>
      <input type="hidden" name="csrfmiddlewaretoken" value={session.csrf} />
      <input type="hidden" name="ui" value="classic" />
      <input type="hidden" name="path" value={pathname + search} />
      <button className="nav-item switch">
        <Repeat2 size={20} aria-hidden="true" />
        {t("Back to the classic UI")}
      </button>
    </form>
  );
}

function MainNavigation() {
  const { session, can } = useSession();
  const { submit } = useSubmit();
  const isStaff = session.user?.is_staff;

  return (
    <nav className="main-navigation" aria-label={t("Menu")}>
      <SwitchToClassic />
      <NavLink className="nav-item wide-only" to="/dashboard/">
        <LayoutDashboard size={20} aria-hidden="true" />
        {t("Dashboard")}
      </NavLink>
      <NavLink className="nav-item wide-only" to="/timeline/">
        <History size={20} aria-hidden="true" />
        {t("Timeline")}
      </NavLink>
      {can("core.view_timer") && (
        <NavLink className="nav-item wide-only" to="/timers/">
          <TimerIcon size={20} aria-hidden="true" />
          {t("Timers")}
        </NavLink>
      )}

      {session.timers?.map((timer) => (
        <NavLink
          key={timer.id}
          className="nav-item running"
          to={`/timers/${timer.id}/`}
        >
          <span className="nav-label">{timer.title}</span>
          <Elapsed seconds={timer.elapsed} />
        </NavLink>
      ))}

      {navigation.map(({ title, items }) => (
        <section key={title}>
          <h3>{t(title)}</h3>
          {items.map(
            (item) =>
              can(permission(item, "view")) && (
                <NavLink
                  key={item.path}
                  className="nav-item"
                  to={`/${item.path}/`}
                >
                  <TypeIcon type={item.model} />
                  {t(item.title)}
                </NavLink>
              ),
          )}
        </section>
      ))}

      <section>
        <h3>{session.user?.name}</h3>
        <NavLink className="nav-item" to="/user/settings/">
          {t("Settings")}
        </NavLink>
        <NavLink className="nav-item" to="/user/password/">
          {t("Password")}
        </NavLink>
        <NavLink className="nav-item" to="/user/add-device/">
          {t("Add a device")}
        </NavLink>
        <button
          className="nav-item"
          onClick={() =>
            submit("/logout/", undefined, () => loadPage("/login/"))
          }
        >
          {t("Logout")}
        </button>
      </section>

      <section>
        <h3>{t("Site")}</h3>
        <a className="nav-item" href={`${config.root}api/`}>
          {t("API Browser")}
        </a>
        {isStaff && (
          <>
            <NavLink className="nav-item" to="/settings/">
              {t("Settings")}
            </NavLink>
            <NavLink className="nav-item" to="/tags/">
              {t("Tags")}
            </NavLink>
            <NavLink className="nav-item" to="/users/">
              {t("Users")}
            </NavLink>
            <a className="nav-item" href={`${config.root}admin/`}>
              {t("Database Admin")}
            </a>
          </>
        )}
      </section>

      <section>
        <h3>{t("Support")}</h3>
        <a className="nav-item" href="https://github.com/babybuddy/babybuddy">
          {t("Source Code")}
        </a>
        <a className="nav-item" href="https://gitter.im/babybuddy/Lobby">
          {t("Chat / Support")}
        </a>
        <p className="version">v{session.version}</p>
      </section>
    </nav>
  );
}

function AddMenu() {
  const { can } = useSession();
  return (
    <>
      <div className="add-grid">
        {quickAdd
          .filter((item) => can(permission(item, "add")))
          .flatMap((item) => [
            <NavLink
              key={item.path}
              className="add-item"
              data-type={item.model}
              to={`/${item.path}/add/`}
            >
              <item.icon aria-hidden="true" />
              {t(item.singular)}
            </NavLink>,
            item.path === "feedings" && (
              <NavLink
                key="bottle"
                className="add-item"
                data-type={item.model}
                to="/feedings/bottle/add/"
              >
                <Milk aria-hidden="true" />
                {t("Bottle Feeding")}
              </NavLink>
            ),
          ])}
        {navigation[1].items
          .filter((item) => can(permission(item, "add")))
          .map((item) => (
            <NavLink
              key={item.path}
              className="add-item wide-only"
              data-type={item.model}
              to={`/${item.path}/add/`}
            >
              <item.icon aria-hidden="true" />
              {t(item.singular)}
            </NavLink>
          ))}
      </div>
      <QuickTimers />
    </>
  );
}

export function Layout() {
  const { session, can } = useSession();
  const canAdd = [...quickAdd, ...navigation[1].items, byPath.timers].some(
    (item) => can(permission(item, "add")),
  );
  const navigate = useNavigate();
  const location = useLocation();
  const menu = useRef<HTMLDialogElement>(null);
  const add = useRef<HTMLDialogElement>(null);
  const [wide, setWide] = useState(
    () => window.matchMedia("(min-width: 60rem)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(min-width: 60rem)");
    const update = () => setWide(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Links in messages from the server point to the Django pages.
  const followServerLink = (event: React.MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      ".server-html a",
    );
    if (link && link.pathname.startsWith(config.root)) {
      event.preventDefault();
      navigate("/" + link.pathname.slice(config.root.length));
    }
  };

  const brand = (
    <NavLink className="brand" to="/dashboard/">
      <img src={config.logo} width="28" height="28" alt="" />
      Baby Buddy
    </NavLink>
  );

  return (
    <div className="layout" onClick={followServerLink}>
      {wide ? (
        <aside className="sidebar">
          {brand}
          {canAdd && (
            <button
              className="button primary"
              onClick={() => add.current?.showModal()}
            >
              <Plus size={18} aria-hidden="true" />
              {t("Add")}
            </button>
          )}
          <MainNavigation />
        </aside>
      ) : (
        <header className="top-bar">
          {brand}
          <button
            className="icon-button"
            onClick={() => menu.current?.showModal()}
            aria-label={t("Menu")}
          >
            <Menu />
          </button>
        </header>
      )}

      <main>
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      {!wide && (
        <>
          <nav className="tab-bar" aria-label="Baby Buddy">
            <NavLink to="/dashboard/">
              <LayoutDashboard aria-hidden="true" />
              {t("Dashboard")}
            </NavLink>
            <NavLink to="/timeline/">
              <History aria-hidden="true" />
              {t("Timeline")}
            </NavLink>
            {canAdd && (
              <button
                className="tab-add"
                onClick={() => add.current?.showModal()}
              >
                <CirclePlus aria-hidden="true" />
                {t("Add")}
              </button>
            )}
            {can("core.view_timer") && (
              <NavLink to="/timers/">
                <byPath.timers.icon aria-hidden="true" />
                {t("Timers")}
                {!!session.timers?.length && (
                  <span className="count">{session.timers.length}</span>
                )}
              </NavLink>
            )}
          </nav>
          <Sheet dialog={menu} label={t("Menu")} className="side">
            <MainNavigation />
          </Sheet>
        </>
      )}

      <Sheet dialog={add} label={t("Add")}>
        <AddMenu />
      </Sheet>
      <Toasts />
    </div>
  );
}
