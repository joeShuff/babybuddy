import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Elapsed } from "../components/Elapsed";
import { PageHeader, PageState } from "../components/ui";
import { t } from "../i18n";
import { permission, timerTargets } from "../resources";
import { useData, useSession, useSubmit } from "../session";
import type { Timer } from "../types";

/** How often to check if the timer was changed or stopped elsewhere. */
const STATUS_INTERVAL = 30000;

export function TimerPage() {
  const { pathname } = useLocation();
  const { session, can } = useSession();
  const { data, error, reload } = useData<{ timer: Timer }>(pathname);
  const { submit, busy } = useSubmit();

  useEffect(() => {
    const check = () => {
      if (!document.hidden) reload();
    };
    const interval = setInterval(check, STATUS_INTERVAL);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", check);
    };
  }, [reload]);

  const back = { path: "/timers/", label: t("Timers") };
  if (error === 404) {
    return (
      <div className="narrow">
        <PageHeader title={t("Timer")} back={back} />
        <p className="alert">{t("This timer has already been stopped.")}</p>
      </div>
    );
  }
  if (!data) return <PageState error={error} reload={reload} />;

  const { timer } = data;
  const query =
    `?timer=${timer.id}` + (timer.child ? `&child=${timer.child.slug}` : "");

  return (
    <div className="narrow" data-type="timer">
      <PageHeader title={timer.name} back={back} />
      <div className="panel clock">
        <Elapsed seconds={timer.elapsed} />
        {timer.child && (session.children?.length ?? 0) > 1 && (
          <h2>{timer.child.name}</h2>
        )}
        <p>
          {t("Started")} {timer.started_at}
        </p>
        <p className="help">
          {t("%(timer)s created by %(user)s", {
            timer: timer.name,
            user: timer.user,
          })}
        </p>
      </div>
      <div className="add-grid">
        {timerTargets
          .filter((target) => can(permission(target, "add")))
          .map((target) => (
            <Link
              key={target.path}
              className="add-item"
              data-type={target.model}
              to={`/${target.path}/add/${query}`}
            >
              <target.icon aria-hidden="true" />
              {t(target.singular)}
            </Link>
          ))}
      </div>
      <div className="form-actions">
        {can("core.change_timer") && (
          <>
            <button
              className="button"
              disabled={busy}
              onClick={() =>
                submit(`${pathname}restart/`, undefined, () => reload())
              }
            >
              <RotateCcw size={18} aria-hidden="true" />
              {t("Restart timer")}
            </button>
            <Link className="button" to={`${pathname}edit/`}>
              <Pencil size={18} aria-hidden="true" />
              {t("Edit")}
            </Link>
          </>
        )}
        {can("core.delete_timer") && (
          <Link className="button danger" to={`${pathname}delete/`}>
            <Trash2 size={18} aria-hidden="true" />
            {t("Delete")}
          </Link>
        )}
      </div>
    </div>
  );
}
