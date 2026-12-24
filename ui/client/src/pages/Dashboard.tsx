import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { CircleCheck, Pencil, Plus } from "lucide-react";
import { ChildFacts, ChildHeader } from "../components/ChildHeader";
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

/** Totals per day, as levels. Select a day to see its total. */
function Days({ card }: { card: Card }) {
  // Days are in order from today to a week ago.
  const [selected, setSelected] = useState(0);
  const days = card.days!;
  const max = Math.max(...days.map((day) => day.value), 0);
  const day = days[selected];
  return (
    <article className="level-row">
      <header>
        <Title card={card} />
        <p className="headline">{day.text}</p>
        <p className="facts">
          <span>{day.label}</span>
          <span>{day.count}</span>
        </p>
      </header>
      <div className="faders">
        {days
          .map((item, index) => {
            const fraction = max && item.value / max;
            return (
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
                  style={
                    {
                      "--fraction": fraction,
                      "--level": `${fraction * 100}%`,
                    } as CSSProperties
                  }
                />
              </button>
            );
          })
          .reverse()}
      </div>
      <p className="scale" aria-hidden="true">
        <span>{days[days.length - 1].label}</span>
        <span>{days[0].label}</span>
      </p>
    </article>
  );
}

/** What each day was made up of, as stacked bars. */
function Split({ card }: { card: Card }) {
  return (
    <>
      {!card.days!.length && <p className="headline">{card.subtitle}</p>}
      {card.days!.map((day) => (
        <div key={day.label} className="split">
          <p className="split-day">
            <span>{day.label}</span>
            <small>{day.summary}</small>
          </p>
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
        <button
          className="icon-button"
          onClick={() => setIndex(index + 1)}
          disabled={index >= methods.length - 1}
          aria-label={t("Previous")}
        >
          <PreviousIcon />
        </button>
      }
      next={
        <button
          className="icon-button"
          onClick={() => setIndex(index - 1)}
          disabled={index === 0}
          aria-label={t("Next")}
        >
          <NextIcon />
        </button>
      }
    >
      <div>
        <p className="headline">{method.text}</p>
        <p className="facts">{method.label}</p>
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

function RunningTimers({ card, child }: { card: Card; child?: Child }) {
  return (
    <section className="running-timers">
      <header>
        <Title card={card} />
        <AddButton card={card} child={child} />
      </header>
      <ul>
        {card.timers!.map((timer) => (
          <li key={timer.id}>
            <Link to={`/timers/${timer.id}/`}>
              <span>
                <strong>{timer.title}</strong>
                <small>{timer.started}</small>
              </span>
              <Elapsed seconds={timer.elapsed} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Title({ card }: { card: Card }) {
  return (
    <h2>{card.path ? <Link to={card.path}>{card.title}</Link> : card.title}</h2>
  );
}

function AddButton({ card, child }: { card: Card; child?: Child }) {
  const { can } = useSession();
  const resource = byPath[card.path?.replaceAll("/", "") ?? ""];
  if (!resource || !can(permission(resource, "add"))) return null;
  return (
    <Link
      className="icon-button"
      to={`${card.path}add/${child ? `?child=${child.slug}` : ""}`}
      aria-label={t(resource.add)}
    >
      <Plus size={22} />
    </Link>
  );
}

/** How long ago something last happened, or how much today, with its details. */
function LedgerRow({ card, child }: { card: Card; child?: Child }) {
  const details = [card.subtitle, ...(card.lines ?? [])].filter(Boolean);
  return (
    <article className="ledger-row">
      <TypeIcon type={card.type} />
      <div className="what">
        <Title card={card} />
        <p className="facts">
          {details.map((detail, index) => (
            <span key={index}>{detail}</span>
          ))}
        </p>
        {card.badge && (
          <p className="badge">
            <CircleCheck size={16} aria-hidden="true" />
            {card.badge}
          </p>
        )}
      </div>
      <p className="headline">{card.headline ?? t("None")}</p>
      <div className="actions">
        {card.edit_path && (
          <Link
            className="icon-button"
            to={card.edit_path}
            aria-label={`${t("Edit")}: ${card.title}`}
          >
            <Pencil size={18} />
          </Link>
        )}
        {card.kind !== "list" && <AddButton card={card} child={child} />}
      </div>
    </article>
  );
}

const bodies: Record<string, (props: { card: Card }) => ReactNode> = {
  methods: Methods,
  notes: Notes,
  split: Split,
  stats: Statistics,
};

function RecordSection({ card, child }: { card: Card; child?: Child }) {
  const Body = bodies[card.kind];
  return (
    <article className="record">
      <header>
        <Title card={card} />
        {card.kind === "notes" && <AddButton card={card} child={child} />}
      </header>
      <div className="record-body">
        <Body card={card} />
      </div>
    </article>
  );
}

/**
 * How long ago things happened, next to the levels of the last days, followed by
 * everything else.
 */
function Cards({ cards, child }: { cards: Card[]; child?: Child }) {
  const running = cards.filter((card) => card.timers?.length);
  const ledger = cards.filter((card) =>
    ["last", "list", "timers"].includes(card.kind),
  );
  const days = cards.filter((card) => card.kind === "days");
  const records = (...kinds: string[]) =>
    cards.filter((card) => kinds.includes(card.kind));
  // The weeks are the tallest, so they are not in the same column.
  const weeks = records("split");
  const columns = [
    [...records("methods"), ...weeks.slice(1)],
    [...weeks.slice(0, 1), ...records("notes")],
    records("stats"),
  ].filter((column) => column.length > 0);

  return (
    <>
      <div className="overview">
        <div>
          {running.map((card) => (
            <RunningTimers key={card.id} card={card} child={child} />
          ))}
          <div className="ledger">
            {ledger
              .filter((card) => !running.includes(card))
              .map((card) => (
                <LedgerRow key={card.id} card={card} child={child} />
              ))}
          </div>
        </div>
        {days.length > 0 && (
          <section className="panel">
            {days.map((card) => (
              <Days key={card.id} card={card} />
            ))}
          </section>
        )}
      </div>
      <div className="records">
        {columns.map((column) => (
          <div key={column[0].id}>
            {column.map((card) => (
              <RecordSection key={card.id} card={card} child={child} />
            ))}
          </div>
        ))}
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
            <article key={child.id} className="child-row">
              <img className="avatar" src={child.picture} alt="" />
              <div>
                <h2>
                  <Link to={`${base}dashboard/`}>{child.name}</Link>
                </h2>
                <ChildFacts child={child} />
              </div>
              <nav aria-label={child.name}>
                <Link className="button" to={`${base}dashboard/`}>
                  {t("Dashboard")}
                </Link>
                <Link className="button" to={base}>
                  {t("Timeline")}
                </Link>
                <Link className="button" to={`${base}reports`}>
                  {t("Reports")}
                </Link>
              </nav>
            </article>
          );
        })}
      </div>
      <Cards cards={data.cards} />
    </>
  );
}
