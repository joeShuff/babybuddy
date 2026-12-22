import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { useTitle } from "./ui";
import { t } from "../i18n";
import { useSession } from "../session";
import type { Child } from "../types";

export function ChildFacts({ child }: { child: Child }) {
  return (
    <p className="facts">
      <span>{child.age}</span>
      <span>
        {t("Born")} {child.born}
      </span>
    </p>
  );
}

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
          <span className="child-select">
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
            <ChevronDown size={20} aria-hidden="true" />
          </span>
        )}
        <ChildFacts child={child} />
      </div>
      <nav className="tabs" aria-label={child.name}>
        <NavLink to={`${base}dashboard/`}>{t("Dashboard")}</NavLink>
        <NavLink to={base} end>
          {t("Timeline")}
        </NavLink>
        <NavLink to={`${base}reports`}>{t("Reports")}</NavLink>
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
