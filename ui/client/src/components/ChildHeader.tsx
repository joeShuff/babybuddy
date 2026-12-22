import { Link, NavLink, useLocation, useNavigate } from "react-router";
import {
  ChartLine,
  History,
  LayoutDashboard,
  Pencil,
  Trash2,
} from "lucide-react";
import { useTitle } from "./ui";
import { t } from "../i18n";
import { useSession } from "../session";
import type { Child } from "../types";

/** Who a page is about, with links to the other pages of the child. */
export function ChildHeader({ child }: { child: Child }) {
  const { session, can } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const base = `/children/${child.slug}/`;
  const others = session.children;
  useTitle(child.name);

  return (
    <header className="child-header">
      <img className="avatar" src={child.picture} alt="" />
      <div className="child-name">
        <h1 className={others.length > 1 ? "visually-hidden" : undefined}>
          {child.name}
        </h1>
        {others.length > 1 && (
          <select
            aria-label={t("Child")}
            value={child.slug}
            onChange={(event) =>
              navigate(
                pathname.replace(
                  `/children/${child.slug}/`,
                  `/children/${event.target.value}/`,
                ),
              )
            }
          >
            {others.map((other) => (
              <option key={other.slug} value={other.slug}>
                {other.name}
              </option>
            ))}
          </select>
        )}
        <p>
          {child.age} · {t("Born")} {child.born}
        </p>
      </div>
      <nav className="tabs" aria-label={child.name}>
        <NavLink to={`${base}dashboard/`}>
          <LayoutDashboard size={18} aria-hidden="true" />
          {t("Dashboard")}
        </NavLink>
        <NavLink to={base} end>
          <History size={18} aria-hidden="true" />
          {t("Timeline")}
        </NavLink>
        <NavLink to={`${base}reports`}>
          <ChartLine size={18} aria-hidden="true" />
          {t("Reports")}
        </NavLink>
        <span className="spacer" />
        {can("core.change_child") && (
          <Link
            className="icon-button"
            to={`${base}edit/`}
            aria-label={t("Edit")}
          >
            <Pencil size={18} />
          </Link>
        )}
        {can("core.delete_child") && (
          <Link
            className="icon-button"
            to={`${base}delete/`}
            aria-label={t("Delete")}
          >
            <Trash2 size={18} />
          </Link>
        )}
      </nav>
    </header>
  );
}
