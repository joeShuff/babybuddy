import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Pencil, RotateCcw, Square, Trash2 } from "lucide-react";
import { ClassicForm } from "../components/ClassicForm";
import { Elapsed } from "../components/Elapsed";
import { SaveAs, timerName, useTimers } from "../components/Log";
import { PageHeader, PageState } from "../components/ui";
import { shortDuration } from "../duration";
import { t } from "../i18n";
import { REFRESH, useData, useSession, useSubmit } from "../session";
import type { Timer } from "../types";

/** How often to check if the timer was changed or stopped elsewhere. */
const STATUS_INTERVAL = 30000;

/** Minutes to add when it was started too late. */
const EARLIER = [5, 10, 15, 30];

export function TimerPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { session, can, logging } = useSession();
  const { stop } = useTimers();
  const { submit, busy } = useSubmit();
  const { data, error, reload } = useData<{
    timer: Timer & { started_at: string };
  }>(pathname);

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
        <p>{t("This timer has already been stopped.")}</p>
        <button className="button" onClick={() => navigate("/dashboard/")}>
          {t("Home")}
        </button>
      </div>
    );
  }
  if (!data) return <PageState error={error} reload={reload} />;

  const { timer } = data;
  const startEarlier = (minutes: number) => {
    const body = new FormData();
    if (timer.child) body.set("child", String(timer.child.id));
    body.set("name", timer.label);
    body.set(
      "start",
      new Date(Date.parse(timer.start) - minutes * 60000).toISOString(),
    );
    submit(
      `${pathname}edit/`,
      body,
      () => window.dispatchEvent(new Event(REFRESH)),
      // The clock shows it.
      () => {},
    );
  };

  return (
    <div className="narrow">
      <PageHeader title={timerName(timer)} back={back}>
        {can("core.change_timer") && (
          <Link
            className="icon-button"
            to={`${pathname}edit/`}
            aria-label={t("Edit")}
          >
            <Pencil size={20} />
          </Link>
        )}
        {can("core.delete_timer") && (
          <Link
            className="icon-button"
            to={`${pathname}delete/`}
            aria-label={t("Delete")}
          >
            <Trash2 size={20} />
          </Link>
        )}
      </PageHeader>
      <div className="clock">
        <Elapsed start={timer.start} />
        <p className="facts">
          {timer.child && session.children.length > 1 && (
            <span>{timer.child.name}</span>
          )}
          <span>{timer.started}</span>
        </p>
      </div>
      {can("core.change_timer") && (
        <section className="field">
          <h2>{t("Started earlier")}</h2>
          <div className="chips">
            {EARLIER.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className="chip"
                disabled={busy}
                onClick={() => startEarlier(minutes)}
              >
                +{shortDuration(minutes)}
              </button>
            ))}
          </div>
        </section>
      )}
      {timer.kind && (
        <button
          className="button primary wide"
          disabled={logging}
          onClick={() => stop(timer, timer.kind!)}
        >
          <Square size={14} fill="currentColor" aria-hidden="true" />
          {t("Stop and save")}
        </button>
      )}
      <section className="field">
        <h2>
          {timer.kind ? t("Save as something else") : t("Stop and save as")}
        </h2>
        <SaveAs timer={timer} />
      </section>
      {can("core.change_timer") && (
        <ClassicForm path={`${pathname}restart/`}>
          <button className="button quiet">
            <RotateCcw size={18} aria-hidden="true" />
            {t("Restart timer")}
          </button>
        </ClassicForm>
      )}
    </div>
  );
}
