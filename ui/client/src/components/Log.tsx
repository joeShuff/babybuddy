import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Check, Play, Plus, Square } from "lucide-react";
import { shortDuration } from "../duration";
import { t } from "../i18n";
import { byPath, permission } from "../resources";
import { useSession } from "../session";
import type { Card, Child, Timer } from "../types";
import { Elapsed } from "./Elapsed";
import { TypeIcon } from "./ui";

/**
 * What a timer can be for, by the name it gets. The same as `TIMER_KINDS` in
 * `ui/quick.py`.
 */
const TIMER_KINDS: Record<string, { path: string; method?: string }> = {
  Sleep: { path: "sleep" },
  "Left breast": { path: "feedings", method: "left breast" },
  "Right breast": { path: "feedings", method: "right breast" },
  Feeding: { path: "feedings" },
  "Tummy Time": { path: "tummy-time" },
  Pumping: { path: "pumping" },
  "Both breasts": { path: "feedings", method: "both breasts" },
};

export const timerModel = (kind: string | null) =>
  kind ? byPath[TIMER_KINDS[kind].path].model : "timer";

/** What to call a timer. */
export const timerName = (timer: Timer) =>
  timer.kind ? t(timer.kind) : timer.name;

export function useTimers() {
  const { log, session } = useSession();
  return {
    start: (kind: string | null, child?: Child) =>
      log({
        resource: "timers",
        params: { child: child?.slug },
        data: {
          ...(child && { child: String(child.id) }),
          ...(kind && { name: kind }),
        },
      }),
    /** Save what was timed. */
    stop: (timer: Timer, kind: string) => {
      const { path, method } = TIMER_KINDS[kind];
      return log({
        resource: path,
        params: { timer: timer.id, child: timer.child?.slug, method },
        timer,
      });
    },
    running: (kind: string, child?: Child) =>
      session.timers.find(
        (timer) => timer.kind === kind && timer.child?.id === child?.id,
      ),
  };
}

/** A button that saves something at once. */
function Key({
  type,
  onClick,
  children,
}: {
  type: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const { logging } = useSession();
  return (
    <button
      type="button"
      className="key"
      data-type={type}
      disabled={logging}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Starts a timer, or stops it and saves the entry. */
function TimerKey({
  kind,
  child,
  label,
}: {
  kind: string;
  child?: Child;
  /** What to call it when the row has more than one. */
  label?: string;
}) {
  const { can } = useSession();
  const { start, stop, running } = useTimers();
  const model = timerModel(kind);
  const timer = running(kind, child);
  if (!can(`core.add_${model}`)) return null;
  if (timer) {
    return (
      <Key type="stop" onClick={() => stop(timer, kind)}>
        <Square size={14} fill="currentColor" aria-hidden="true" />
        {label ? t(label) : t("Stop")}
        {label && <span className="visually-hidden">{t("Stop")}</span>}
      </Key>
    );
  }
  if (!can("core.add_timer")) return null;
  return (
    <Key type={model} onClick={() => start(kind, child)}>
      <Play size={14} fill="currentColor" aria-hidden="true" />
      {t(label ?? "Start")}
    </Key>
  );
}

/** Everything a timer can be saved as, for a timer that does not say. */
export function SaveAs({ timer }: { timer: Timer }) {
  const { can } = useSession();
  const { stop } = useTimers();
  return (
    <div className="keys">
      {Object.keys(TIMER_KINDS)
        .filter(
          (kind) => kind !== timer.kind && can(`core.add_${timerModel(kind)}`),
        )
        .map((kind) => (
          <Key
            key={kind}
            type={timerModel(kind)}
            onClick={() => stop(timer, kind)}
          >
            {t(kind)}
          </Key>
        ))}
    </div>
  );
}

/** A running timer, with a button that saves it. */
export function RunningTimer({ timer }: { timer: Timer }) {
  const { session, logging } = useSession();
  const { stop } = useTimers();
  const [choosing, setChoosing] = useState(false);
  return (
    <li className="running">
      <TypeIcon type={timerModel(timer.kind)} />
      <Link to={`/timers/${timer.id}/`}>
        {timerName(timer)}
        {timer.child && session.children.length > 1 && (
          <small>{timer.child.name}</small>
        )}
      </Link>
      <Elapsed start={timer.start} />
      <button
        type="button"
        className="button primary"
        disabled={logging}
        aria-expanded={timer.kind ? undefined : choosing}
        onClick={() =>
          timer.kind ? stop(timer, timer.kind) : setChoosing(!choosing)
        }
      >
        <Square size={14} fill="currentColor" aria-hidden="true" />
        {t("Stop")}
      </button>
      {choosing && !timer.kind && <SaveAs timer={timer} />}
    </li>
  );
}

/** Starts a timer with one tap. */
export function StartTimer({ child }: { child?: Child }) {
  const { can, session } = useSession();
  const { start } = useTimers();
  const kinds = [
    "Sleep",
    ...(child?.habits?.feeding.breast ? ["Left breast", "Right breast"] : []),
    "Feeding",
    "Tummy Time",
    "Pumping",
  ].filter((kind) => can(`core.add_${timerModel(kind)}`));
  return (
    <>
      {session.timers.length > 0 && (
        <ul className="running-list">
          {session.timers.map((timer) => (
            <RunningTimer key={timer.id} timer={timer} />
          ))}
        </ul>
      )}
      {can("core.add_timer") && (
        <div className="keys even">
          {kinds.map((kind) => (
            <Key
              key={kind}
              type={timerModel(kind)}
              onClick={() => start(kind, child)}
            >
              <TypeIcon type={timerModel(kind)} />
              {t(kind)}
            </Key>
          ))}
          <Key type="timer" onClick={() => start(null, child)}>
            <TypeIcon type="timer" />
            {t("Decide later")}
          </Key>
        </div>
      )}
      <Link className="more-link" to="/timers/">
        {t("Timers")}
      </Link>
    </>
  );
}

/** How long ago something was, as short as possible. */
function Ago({ at }: { at: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(interval);
  }, [at]);
  const minutes = Math.max(0, Math.floor((now - Date.parse(at)) / 60000));
  return (
    <time className="ago" dateTime={at}>
      {t("%(time_ago)s ago", { time_ago: shortDuration(minutes) })}
    </time>
  );
}

interface RowProps {
  path: string;
  child: Child;
  card?: Card;
  /** What to add to the details. */
  extra?: string;
  /** Whether there is only one key, that fits next to the details. */
  single?: boolean;
  children?: ReactNode;
}

/** One kind of entry: when it last happened, and the ways to log it again. */
function Row({ path, child, card, extra, single, children }: RowProps) {
  const { can } = useSession();
  const resource = byPath[path];
  const details = [
    ...(card?.kind === "list"
      ? [card.headline]
      : [card?.subtitle, ...(card?.lines ?? [])]),
    extra,
  ].filter(Boolean);
  const facts = details.map((detail, index) => (
    <span key={index}>{detail}</span>
  ));
  return (
    <article className="log-row" data-single={single ? "" : undefined}>
      <TypeIcon type={resource.model} />
      <div className="what">
        <h2>
          <Link to={`/${path}/`}>{t(resource.singular)}</Link>
        </h2>
        {facts.length > 0 &&
          (card?.edit_path ? (
            <Link
              className="facts"
              to={card.edit_path}
              aria-label={`${t("Edit")}: ${details.join(", ")}`}
            >
              {facts}
            </Link>
          ) : (
            <p className="facts">{facts}</p>
          ))}
        {card?.badge && (
          <p className="badge">
            <Check size={16} aria-hidden="true" />
            {card.badge}
          </p>
        )}
      </div>
      {card?.at && <Ago at={card.at} />}
      {can(permission(resource, "add")) && (
        <div className="keys">
          {children}
          <Link
            className="key plus"
            to={`/${path}/add/?child=${child.slug}`}
            aria-label={t(resource.add)}
          >
            <Plus size={18} aria-hidden="true" />
          </Link>
        </div>
      )}
    </article>
  );
}

function FeedingKeys({ child }: { child: Child }) {
  const { log } = useSession();
  const { breast, bottle } = child.habits!.feeding;
  return (
    <>
      {breast ? (
        <>
          <TimerKey kind="Left breast" label="Left" child={child} />
          <TimerKey kind="Right breast" label="Right" child={child} />
        </>
      ) : (
        <TimerKey kind="Feeding" child={child} />
      )}
      {bottle?.amount ? (
        <Key
          type="feeding"
          onClick={() =>
            log({
              resource: "feedings",
              form: "feedings/bottle",
              params: { child: child.slug, like: bottle.id },
            })
          }
        >
          {bottle.type} <b className="dose">{bottle.amount}</b>
        </Key>
      ) : (
        <Link
          className="key"
          data-type="feeding"
          to={`/feedings/bottle/add/?child=${child.slug}`}
        >
          {t("Bottle")}
        </Link>
      )}
    </>
  );
}

function ChangeKeys({ child }: { child: Child }) {
  const { log } = useSession();
  const change = (data: Record<string, string>) =>
    log({ resource: "changes", params: { child: child.slug }, data });
  return (
    <>
      <Key type="diaperchange" onClick={() => change({ wet: "on" })}>
        {t("Wet")}
      </Key>
      <Key type="diaperchange" onClick={() => change({ solid: "on" })}>
        {t("Solid")}
      </Key>
      <Key
        type="diaperchange"
        onClick={() => change({ wet: "on", solid: "on" })}
      >
        {t("Both")}
      </Key>
    </>
  );
}

/** The rows that are always shown, and those only for families that use them. */
const ALWAYS = ["feeding", "diaperchange", "sleep"];

/**
 * Everything that happens many times a day, to log with one tap.
 */
export function LogPad({
  child,
  cards = [],
  all,
}: {
  child: Child;
  cards?: Card[];
  /** Also show what was never logged before. */
  all?: boolean;
}) {
  const { can } = useSession();
  if (!child.habits) return null;
  const { used, medications } = child.habits;
  const byId = Object.fromEntries(cards.map((card) => [card.id, card]));
  const naps = byId._sleep_naps_day?.headline ?? undefined;

  const rows: Record<string, ReactNode> = {
    feeding: (
      <Row path="feedings" child={child} card={byId._feeding_last}>
        <FeedingKeys child={child} />
      </Row>
    ),
    diaperchange: (
      <Row path="changes" child={child} card={byId._diaperchange_last}>
        <ChangeKeys child={child} />
      </Row>
    ),
    sleep: (
      <Row
        path="sleep"
        single
        child={child}
        card={byId._sleep_last}
        extra={naps}
      >
        <TimerKey kind="Sleep" child={child} />
      </Row>
    ),
    medication: (
      <Row path="medication" child={child} card={byId._medication_last}>
        {medications.slice(0, 2).map((medication) => (
          <Link
            key={medication.id}
            className="key"
            data-type="medication"
            to={`/medication/add/?child=${child.slug}&like=${medication.id}`}
          >
            <span className="clip">{medication.name}</span>
          </Link>
        ))}
      </Row>
    ),
    tummytime: (
      <Row path="tummy-time" single child={child} card={byId._tummytime_day}>
        <TimerKey kind="Tummy Time" child={child} />
      </Row>
    ),
    pumping: (
      <Row path="pumping" single child={child} card={byId._pumping_last}>
        <TimerKey kind="Pumping" child={child} />
      </Row>
    ),
  };

  return (
    <div className="log">
      {Object.entries(rows)
        .filter(([model]) =>
          all
            ? can(`core.add_${model}`)
            : (ALWAYS.includes(model) || used.includes(model)) &&
              (can(`core.view_${model}`) || can(`core.add_${model}`)),
        )
        .map(([model, row]) => (
          <div key={model}>{row}</div>
        ))}
    </div>
  );
}
