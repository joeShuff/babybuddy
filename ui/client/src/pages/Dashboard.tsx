import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link, Navigate, useLocation } from "react-router";
import { Plus, SlidersHorizontal } from "lucide-react";
import { ChildHeader } from "../components/ChildHeader";
import { Sheet } from "../components/Layout";
import { LogPad } from "../components/Log";
import {
  ArrangeSections,
  hasData,
  useSections,
  type Section,
} from "../components/Sections";
import { NextIcon, PageState, PreviousIcon, Stepper } from "../components/ui";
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

/** Totals per day, as bars. Select a day to see its total. */
function Days({ card }: { card: Card }) {
  // Days are in order from today to a week ago.
  const [selected, setSelected] = useState(0);
  const days = card.days!;
  const max = Math.max(...days.map((day) => day.value), 0);
  const day = days[selected];
  return (
    <article className="day-row">
      <h2>
        <Link to={card.path!}>{card.title}</Link>
      </h2>
      <div className="bars">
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
                style={
                  {
                    "--level": `${max && (item.value / max) * 100}%`,
                  } as CSSProperties
                }
              />
            </button>
          ))
          .reverse()}
      </div>
      <p className="total">
        <span className="headline">{day.text}</span>
        <small>{[day.label, day.count].filter(Boolean).join(", ")}</small>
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

/** Sections of the same group that are next to each other. */
function Group({
  sections,
  child,
  cards,
}: {
  sections: Section[];
  child: Child;
  cards: Card[];
}) {
  const { group } = sections[0];
  if (group === "log") {
    return (
      <LogPad
        child={child}
        cards={cards}
        models={sections.map(({ id }) => id)}
      />
    );
  }
  const own = sections.map(({ id }) => cards.find((card) => card.id === id)!);
  return group === "days" ? (
    <section className="days">
      {own.map((card) => (
        <Days key={card.id} card={card} />
      ))}
    </section>
  ) : (
    <div className="records">
      {own.map((card) => (
        <RecordSection key={card.id} card={card} child={child} />
      ))}
    </div>
  );
}

function Home({ child, cards }: { child: Child; cards: Card[] }) {
  const { sections, isShown } = useSections(child);
  const arrange = useRef<HTMLDialogElement>(null);
  const groups: Section[][] = [];
  sections
    .filter((section) => {
      if (!isShown(section)) return false;
      if (section.group === "log") return true;
      const card = cards.find(({ id }) => id === section.id);
      return section.group === "days" ? hasData(card) : !!card;
    })
    .forEach((section) => {
      const last = groups.at(-1);
      if (last?.[0].group === section.group) last.push(section);
      else groups.push([section]);
    });
  return (
    <div className="home">
      <ChildHeader child={child} />
      {groups.map((group) => (
        <Group key={group[0].id} sections={group} child={child} cards={cards} />
      ))}
      <button
        type="button"
        className="button quiet arrange-button"
        onClick={() => arrange.current?.showModal()}
      >
        <SlidersHorizontal size={18} aria-hidden="true" />
        {t("Customize home")}
      </button>
      <Sheet dialog={arrange} label={t("Customize home")}>
        <ArrangeSections child={child} cards={cards} />
      </Sheet>
    </div>
  );
}

export function ChildDashboardPage() {
  const { pathname } = useLocation();
  const { session } = useSession();
  const { data, error, reload } = useData<{ child: Child; cards: Card[] }>(
    pathname,
  );
  useAutoRefresh(reload);
  if (!data) return <PageState error={error} reload={reload} />;
  // The session has what this child usually needs.
  const child =
    session.children.find((item) => item.id === data.child.id) ?? data.child;
  return <Home child={child} cards={data.cards} />;
}

/** Opens the page of the child that was last used. */
export function DashboardPage() {
  const { child } = useSession();
  return child ? (
    <Navigate to={`/children/${child.slug}/dashboard/`} replace />
  ) : (
    <NoChildren />
  );
}

/** The server redirects to the welcome page. */
function NoChildren() {
  const { error, reload } = useData("/dashboard/");
  return <PageState error={error} reload={reload} />;
}
