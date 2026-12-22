import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { CircleCheck, Pencil, Plus } from "lucide-react";
import { ChildHeader } from "../components/ChildHeader";
import { Elapsed } from "../components/Elapsed";
import {
  NextIcon,
  PageHeader,
  PageState,
  PreviousIcon,
  Stepper,
  TypeIcon,
} from "../components/ui";
import { t } from "../i18n";
import { byPath, permission } from "../resources";
import { useData, useSession } from "../session";
import type { Card, Child } from "../types";

/** Reload while the page is visible, at the rate from the user's settings. */
function useAutoRefresh(reload: () => void) {
  const { session } = useSession();
  useEffect(() => {
    const update = () => {
      if (!document.hidden) reload();
    };
    window.addEventListener("focus", update);
    const interval = session.refresh && setInterval(update, session.refresh);
    return () => {
      window.removeEventListener("focus", update);
      if (interval) clearInterval(interval);
    };
  }, [reload, session.refresh]);
}

/** Totals per day as columns. Select a day to see its total. */
function Days({ card }: { card: Card }) {
  // Days are in order from today to a week ago.
  const [selected, setSelected] = useState(0);
  const days = card.days!;
  const max = Math.max(...days.map((day) => day.value), 0);
  const day = days[selected];
  return (
    <>
      <p className="headline">{day.text}</p>
      <p className="subtitle">
        {[day.label, day.count].filter(Boolean).join(" · ")}
      </p>
      <div className="columns">
        {days
          .map((item, index) => (
            <button
              key={index}
              onClick={() => setSelected(index)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setSelected(index);
              }}
              aria-pressed={index === selected}
              aria-label={`${item.label}: ${item.text}`}
            >
              <span
                style={{ height: max ? `${(item.value / max) * 100}%` : 0 }}
              />
            </button>
          ))
          .reverse()}
      </div>
    </>
  );
}

/** What each day was made up of, as stacked bars. */
function Split({ card }: { card: Card }) {
  return (
    <>
      {!card.days!.length && <p className="headline">{card.subtitle}</p>}
      {card.days!.map((day) => (
        <div key={day.label} className="split">
          <div className="split-bar" aria-hidden="true">
            {day.parts.map(
              (part: { value: number }, index: number) =>
                part.value > 0 && (
                  <span
                    key={index}
                    data-part={index}
                    style={{ flexGrow: part.value }}
                  />
                ),
            )}
          </div>
          <div className="split-parts">
            {day.parts.map(
              (part: { value: number; text: string }, index: number) =>
                part.value > 0 && (
                  <span key={index} data-part={index}>
                    {part.text}
                  </span>
                ),
            )}
          </div>
          <small>
            {day.label} · {day.summary}
          </small>
        </div>
      ))}
    </>
  );
}

function Statistics({ card }: { card: Card }) {
  if (!card.stats!.length) {
    return <p className="headline">{t("No data yet")}</p>;
  }
  return (
    <dl className="stats">
      {card.stats!.map((stat) => (
        <div key={stat.title}>
          <dt>{stat.title}</dt>
          <dd>{stat.text ?? <em>{t("Not enough data")}</em>}</dd>
        </div>
      ))}
    </dl>
  );
}

function Methods({ card }: { card: Card }) {
  const [index, setIndex] = useState(0);
  const methods = card.methods!;
  const method = methods[Math.min(index, methods.length - 1)];
  if (!method) return <p className="headline">{t("None")}</p>;
  return (
    <Stepper
      previous={
        index < methods.length - 1 && (
          <button
            className="icon-button"
            onClick={() => setIndex(index + 1)}
            aria-label={t("Previous")}
          >
            <PreviousIcon />
          </button>
        )
      }
      next={
        index > 0 && (
          <button
            className="icon-button"
            onClick={() => setIndex(index - 1)}
            aria-label={t("Next")}
          >
            <NextIcon />
          </button>
        )
      }
    >
      <div>
        <p className="headline">{method.text}</p>
        <p className="subtitle">{method.label}</p>
      </div>
    </Stepper>
  );
}

function Notes({ card }: { card: Card }) {
  if (!card.notes!.length) return <p className="headline">{t("No notes")}</p>;
  return (
    <ul className="plain">
      {card.notes!.map((note) => (
        <li key={note.path}>
          <small>{note.time}</small>
          <p>{note.text}</p>
        </li>
      ))}
    </ul>
  );
}

function Timers({ card }: { card: Card }) {
  if (!card.timers!.length) return <p className="headline">{t("None")}</p>;
  return (
    <ul className="plain">
      {card.timers!.map((timer) => (
        <li key={timer.id}>
          <Link className="timer-link" to={`/timers/${timer.id}/`}>
            <span>
              <strong>{timer.title}</strong>
              <small>{timer.started}</small>
            </span>
            <Elapsed seconds={timer.elapsed} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Also the result of cards that are a single fact with some details. */
function Last({ card }: { card: Card }) {
  return (
    <>
      <p className="headline">{card.headline ?? t("None")}</p>
      {card.subtitle && <p className="subtitle">{card.subtitle}</p>}
      {card.lines?.map((line, index) => (
        <p key={index}>{line}</p>
      ))}
      {card.badge && (
        <p className="badge">
          <CircleCheck size={16} aria-hidden="true" />
          {card.badge}
        </p>
      )}
    </>
  );
}

const bodies: Record<string, (props: { card: Card }) => ReactNode> = {
  days: Days,
  last: Last,
  list: Last,
  methods: Methods,
  notes: Notes,
  split: Split,
  stats: Statistics,
  timers: Timers,
};

function DashboardCard({ card, child }: { card: Card; child?: Child }) {
  const { can } = useSession();
  const Body = bodies[card.kind];
  const type = card.type ?? "statistics";
  const resource = byPath[card.path?.replaceAll("/", "") ?? ""];
  const canAdd =
    resource &&
    ["last", "timers", "notes"].includes(card.kind) &&
    can(permission(resource, "add"));

  return (
    <article className="card" data-type={type} data-kind={card.kind}>
      <header>
        <TypeIcon type={type} />
        <h2>
          {card.path ? <Link to={card.path}>{card.title}</Link> : card.title}
        </h2>
        {card.edit_path && (
          <Link
            className="icon-button"
            to={card.edit_path}
            aria-label={`${t("Edit")}: ${card.title}`}
          >
            <Pencil size={17} />
          </Link>
        )}
        {canAdd && (
          <Link
            className="icon-button"
            to={`${card.path}add/${child ? `?child=${child.slug}` : ""}`}
            aria-label={t(resource.add)}
          >
            <Plus size={20} />
          </Link>
        )}
      </header>
      <Body card={card} />
    </article>
  );
}

/** What happened last at a glance, followed by everything else. */
function Cards({ cards, child }: { cards: Card[]; child?: Child }) {
  const isLast = (card: Card) => card.kind === "last";
  const show = (card: Card) => (
    <DashboardCard key={card.id} card={card} child={child} />
  );
  return (
    <>
      <div className="last-cards">{cards.filter(isLast).map(show)}</div>
      <div className="cards">
        {cards.filter((card) => !isLast(card)).map(show)}
      </div>
    </>
  );
}

export function ChildDashboardPage() {
  const { pathname } = useLocation();
  const { data, error, reload } = useData<{ child: Child; cards: Card[] }>(
    pathname,
  );
  useAutoRefresh(reload);
  if (!data) return <PageState error={error} reload={reload} />;
  return (
    <>
      <ChildHeader child={data.child} />
      <Cards cards={data.cards} child={data.child} />
    </>
  );
}

export function DashboardPage() {
  const { data, error, reload } = useData<{ children: Child[]; cards: Card[] }>(
    "/dashboard/",
  );
  useAutoRefresh(reload);
  if (!data) return <PageState error={error} reload={reload} />;
  return (
    <>
      <PageHeader title={t("Dashboard")} />
      <div className="children">
        {data.children.map((child) => {
          const base = `/children/${child.slug}/`;
          return (
            <article key={child.id} className="child-card">
              <Link to={`${base}dashboard/`}>
                <img src={child.picture} alt="" />
                <h2>{child.name}</h2>
                <p>
                  {child.age} · {t("Born")} {child.born}
                </p>
              </Link>
              <nav>
                <Link to={`${base}dashboard/`}>{t("Dashboard")}</Link>
                <Link to={base}>{t("Timeline")}</Link>
                <Link to={`${base}reports`}>{t("Reports")}</Link>
              </nav>
            </article>
          );
        })}
      </div>
      <Cards cards={data.cards} />
    </>
  );
}
