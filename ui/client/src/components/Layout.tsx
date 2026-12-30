import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  ChartLine,
  ChevronDown,
  History,
  House,
  Menu,
  Plus,
  Repeat2,
  Timer as TimerIcon,
  Users,
  X,
} from "lucide-react";
import { config } from "../config";
import { t } from "../i18n";
import { REFRESH, useSession } from "../session";
import { navigation, permission, quickAdd, byPath } from "../resources";
import { ClassicForm } from "./ClassicForm";
import { LogPad, RunningTimer, StartTimer } from "./Log";
import { ErrorBoundary, TypeIcon, Toasts, useMedia } from "./ui";

/** A panel over the page. Closes on navigation, Escape and outside clicks. */
export function Sheet({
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
    const close = () => dialog.current?.close();
    close();
    // Something was saved.
    window.addEventListener(REFRESH, close);
    return () => window.removeEventListener(REFRESH, close);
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

/** Who entries are for. Pages about a child change along with it. */
function ChildSwitch() {
  const { session, child, setChild } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!child) {
    return (
      <NavLink className="brand" to="/dashboard/">
        <img src={config.logo} width="28" height="28" alt="" />
        Baby Buddy
      </NavLink>
    );
  }
  const face = (
    <>
      <img className="avatar" src={child.picture} alt="" />
      <span>
        <strong>{child.name}</strong>
        <small>{child.age}</small>
      </span>
    </>
  );
  if (session.children.length === 1) {
    return (
      <NavLink className="child-switch" to="/dashboard/">
        {face}
      </NavLink>
    );
  }
  return (
    <label className="child-switch">
      {face}
      <ChevronDown size={18} aria-hidden="true" />
      <select
        aria-label={t("Child")}
        value={child.slug}
        onChange={(event) => {
          setChild(event.target.value);
          const [, page] = pathname.match(/^\/children\/[^/]+\/(.*)$/) ?? [];
          if (page !== undefined) {
            navigate(`/children/${event.target.value}/${page}`);
          }
        }}
      >
        {session.children.map((other) => (
          <option key={other.slug} value={other.slug}>
            {other.name}
          </option>
        ))}
      </select>
    </label>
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
  const { session, can, child } = useSession();
  const isStaff = session.user.is_staff;
  const base = child && `/children/${child.slug}/`;

  return (
    <nav className="main-navigation" aria-label={t("Menu")}>
      <SwitchToClassic />
      <NavLink
        className="nav-item wide-only"
        to={base ? `${base}dashboard/` : "/dashboard/"}
      >
        <House size={18} aria-hidden="true" />
        {t("Home")}
      </NavLink>
      {base && (
        <>
          <NavLink className="nav-item wide-only" to={base} end>
            <History size={18} aria-hidden="true" />
            {t("Timeline")}
          </NavLink>
          <NavLink className="nav-item" to={`${base}reports`}>
            <ChartLine size={18} aria-hidden="true" />
            {t("Reports")}
          </NavLink>
        </>
      )}
      {session.children.length !== 1 && (
        <NavLink className="nav-item" to="/timeline/">
          <Users size={18} aria-hidden="true" />
          {t("Timeline of all children")}
        </NavLink>
      )}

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

      {can("core.view_timer") && (
        <NavLink className="nav-item" to="/timers/">
          <TypeIcon type="timer" />
          {t("Timers")}
        </NavLink>
      )}

      <section>
        <h3>{session.user.name}</h3>
        <NavLink className="nav-item" to="/user/settings/">
          {t("Settings")}
        </NavLink>
        <NavLink className="nav-item" to="/user/password/">
          {t("Password")}
        </NavLink>
        <NavLink className="nav-item" to="/user/add-device/">
          {t("Add a device")}
        </NavLink>
        <ClassicForm path="/logout/">
          <button className="nav-item">{t("Logout")}</button>
        </ClassicForm>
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

/** Everything that can be added, the most usual first. */
function AddMenu() {
  const { can, child } = useSession();
  const query = child ? `?child=${child.slug}` : "";
  return (
    <>
      {child && <LogPad child={child} />}
      <div className="keys even">
        {[byPath.notes, ...navigation[1].items]
          .filter((item) => can(permission(item, "add")))
          .map((item) => (
            <NavLink
              key={item.path}
              className="key"
              to={`/${item.path}/add/${query}`}
            >
              <TypeIcon type={item.model} />
              {t(item.singular)}
            </NavLink>
          ))}
      </div>
    </>
  );
}

/** The timers that are running, on every page, each one tap from saved. */
function RunningTimers() {
  const { session } = useSession();
  if (!session.timers.length) return null;
  return (
    <section className="dock" aria-label={t("Timers")}>
      <ul className="running-list">
        {session.timers.map((timer) => (
          <RunningTimer key={timer.id} timer={timer} />
        ))}
      </ul>
    </section>
  );
}

/** A form is the only thing on the screen, with its own buttons below it. */
const FORM = /\/(add|edit|delete|\d+)\/?$/;

export function Layout() {
  const { can, child, clear } = useSession();
  const canAdd = [...quickAdd, ...navigation[1].items].some((item) =>
    can(permission(item, "add")),
  );
  const canTime = can("core.view_timer") && can("core.add_timer");
  const { pathname } = useLocation();
  const isForm = FORM.test(pathname) && !pathname.startsWith("/timers/");
  const menu = useRef<HTMLDialogElement>(null);
  const add = useRef<HTMLDialogElement>(null);
  const time = useRef<HTMLDialogElement>(null);
  const wide = useMedia("(min-width: 60rem)");

  useEffect(() => {
    window.scrollTo(0, 0);
    // They would be over the buttons of a form.
    if (isForm) clear();
  }, [pathname, isForm, clear]);

  return (
    <div className="layout">
      {wide ? (
        <aside className="sidebar">
          <ChildSwitch />
          <div className="sidebar-actions">
            {canAdd && (
              <button
                className="button primary"
                onClick={() => add.current?.showModal()}
              >
                <Plus size={18} aria-hidden="true" />
                {t("Add")}
              </button>
            )}
            {canTime && (
              <button
                className="button"
                onClick={() => time.current?.showModal()}
              >
                <TimerIcon size={18} aria-hidden="true" />
                {t("Timer")}
              </button>
            )}
          </div>
          <RunningTimers />
          <MainNavigation />
        </aside>
      ) : (
        <header className="top-bar">
          <ChildSwitch />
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
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      {!wide && (
        <>
          {!isForm && (
            <div className="foot">
              <RunningTimers />
              <nav className="tab-bar" aria-label="Baby Buddy">
                <NavLink
                  to={
                    child ? `/children/${child.slug}/dashboard/` : "/dashboard/"
                  }
                >
                  <House aria-hidden="true" />
                  {t("Home")}
                </NavLink>
                <NavLink
                  to={child ? `/children/${child.slug}/` : "/timeline/"}
                  end
                >
                  <History aria-hidden="true" />
                  {t("Timeline")}
                </NavLink>
                {canTime && (
                  <button onClick={() => time.current?.showModal()}>
                    <TimerIcon aria-hidden="true" />
                    {t("Timer")}
                  </button>
                )}
                {canAdd && (
                  <button onClick={() => add.current?.showModal()}>
                    <Plus aria-hidden="true" />
                    {t("Add")}
                  </button>
                )}
              </nav>
            </div>
          )}
          <Sheet dialog={menu} label={t("Menu")} className="side">
            <MainNavigation />
          </Sheet>
        </>
      )}

      <Sheet dialog={add} label={t("Add")}>
        <AddMenu />
      </Sheet>
      <Sheet dialog={time} label={t("Start Timer")}>
        <StartTimer child={child} />
      </Sheet>
      <Toasts />
    </div>
  );
}
