import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";
import { t } from "../i18n";
import { useSession } from "../session";
import type { Card, Child, HomeLayout } from "../types";
import { TypeIcon } from "./ui";

export interface Section {
  /** The id of its card, or the model of its row in the log. Saved in layouts. */
  id: string;
  /** Sections of the same group look like one when they are next to each other. */
  group: "log" | "days" | "records";
  title: string;
  model: string;
  /** Only shown to families that use it, unless they choose otherwise. */
  optional?: boolean;
}

/** What tells sections about the same kind of entry apart. */
const GROUPS = { log: "Quick log", days: "Last days", records: "Details" };

/** Everything on the home page, in the order it has until it is changed. */
const SECTIONS: Section[] = [
  { id: "feeding", group: "log", title: "Feeding", model: "feeding" },
  {
    id: "diaperchange",
    group: "log",
    title: "Diaper Change",
    model: "diaperchange",
  },
  { id: "sleep", group: "log", title: "Sleep", model: "sleep" },
  {
    id: "medication",
    group: "log",
    title: "Medication",
    model: "medication",
    optional: true,
  },
  {
    id: "tummytime",
    group: "log",
    title: "Tummy Time",
    model: "tummytime",
    optional: true,
  },
  {
    id: "pumping",
    group: "log",
    title: "Pumping",
    model: "pumping",
    optional: true,
  },
  {
    id: "_feeding_recent",
    group: "days",
    title: "Recent Feedings",
    model: "feeding",
  },
  { id: "_sleep_recent", group: "days", title: "Recent Sleep", model: "sleep" },
  {
    id: "_pumping_recent",
    group: "days",
    title: "Recent Pumpings",
    model: "pumping",
  },
  {
    id: "_feeding_last_method",
    group: "records",
    title: "Last Feeding Method",
    model: "feeding",
  },
  {
    id: "_diaperchange_types",
    group: "records",
    title: "Diaper Changes",
    model: "diaperchange",
  },
  {
    id: "_breastfeeding",
    group: "records",
    title: "Breastfeeding",
    model: "feeding",
  },
  {
    id: "_notes_recent",
    group: "records",
    title: "Recent Notes",
    model: "note",
  },
  {
    id: "_statistics",
    group: "records",
    title: "Statistics",
    model: "statistics",
  },
];

/** The ids of all sections, with any that the layout does not know yet. */
function fullOrder(layout: HomeLayout) {
  const order = layout.order.filter((id) =>
    SECTIONS.some((section) => section.id === id),
  );
  SECTIONS.forEach(({ id }, index) => {
    if (order.includes(id)) return;
    // After the one it follows by default.
    const previous = SECTIONS[index - 1]?.id;
    order.splice(previous ? order.indexOf(previous) + 1 : 0, 0, id);
  });
  return order;
}

/** The sections this user may see, in their order, and which are shown. */
export function useSections(child: Child) {
  const { session, can } = useSession();
  const { layout } = session;
  const order = fullOrder(layout);
  const sections = order
    .map((id) => SECTIONS.find((section) => section.id === id)!)
    .filter(
      ({ group, model }) =>
        model === "statistics" ||
        can(`core.view_${model}`) ||
        (group === "log" && can(`core.add_${model}`)),
    );
  const isShown = ({ id, model, optional }: Section) =>
    !layout.hide.includes(id) &&
    (layout.show.includes(id) ||
      !optional ||
      !!child.habits?.used.includes(model));
  return { layout, order, sections, isShown };
}

export const hasData = (card?: Card) =>
  !!card && (card.kind !== "days" || card.days!.some((day) => day.value));

/** Where a section is dragged from and to. */
interface Drag {
  from: number;
  to: number;
  offset: number;
}

/** Choose what is on the home page, and in which order. Saves at once. */
export function ArrangeSections({
  child,
  cards,
}: {
  child: Child;
  cards: Card[];
}) {
  const { saveLayout } = useSession();
  const { layout, order, sections, isShown } = useSections(child);
  const [drag, setDrag] = useState<Drag | null>(null);
  const start = useRef({ y: 0, height: 1, sheet: null as Element | null });

  const move = (from: number, to: number) => {
    if (to === from || !sections[to]) return;
    const { id } = sections[from];
    // Sections that are not listed keep their place.
    const moved = order.filter((other) => other !== id);
    const target = moved.indexOf(sections[to].id);
    moved.splice(to > from ? target + 1 : target, 0, id);
    saveLayout({ ...layout, order: moved });
  };

  const toggle = (section: Section) => {
    const without = (ids: string[]) => ids.filter((id) => id !== section.id);
    const show = without(layout.show);
    const hide = without(layout.hide);
    (isShown(section) ? hide : show).push(section.id);
    saveLayout({ ...layout, show, hide });
  };

  const onPointerDown = (event: PointerEvent, index: number) => {
    if (event.button || drag) return;
    const handle = event.currentTarget;
    const sheet = handle.closest("dialog");
    handle.setPointerCapture(event.pointerId);
    start.current = {
      y: event.clientY + (sheet?.scrollTop ?? 0),
      height: handle.closest("li")!.offsetHeight,
      sheet,
    };
    setDrag({ from: index, to: index, offset: 0 });
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!drag) return;
    const { y, height, sheet } = start.current;
    if (sheet) {
      // Bring more of the list in view near the edges.
      const { top, bottom } = sheet.getBoundingClientRect();
      if (event.clientY > bottom - height) sheet.scrollTop += height / 4;
      if (event.clientY < top + height) sheet.scrollTop -= height / 4;
    }
    const last = sections.length - 1 - drag.from;
    const offset = Math.min(
      Math.max(
        event.clientY + (sheet?.scrollTop ?? 0) - y,
        -drag.from * height,
      ),
      last * height,
    );
    setDrag({ ...drag, offset, to: drag.from + Math.round(offset / height) });
  };

  const onDrop = () => {
    if (drag) move(drag.from, drag.to);
    setDrag(null);
  };

  /** How far a row is from its place, in pixels. */
  const shift = (index: number) => {
    if (!drag) return 0;
    const { from, to, offset } = drag;
    if (index === from) return offset;
    if (index > from && index <= to) return -start.current.height;
    if (index < from && index >= to) return start.current.height;
    return 0;
  };

  const isChanged = [layout.order, layout.show, layout.hide].some(
    (ids) => ids.length > 0,
  );

  return (
    <>
      <ul className="arrange" data-dragging={drag ? "" : undefined}>
        {sections.map((section, index) => {
          const card = cards.find(({ id }) => id === section.id);
          return (
            <li
              key={section.id}
              data-dragged={drag?.from === index ? "" : undefined}
              style={{ "--shift": `${shift(index)}px` } as CSSProperties}
            >
              <label>
                <input
                  type="checkbox"
                  checked={isShown(section)}
                  onChange={() => toggle(section)}
                />
                <TypeIcon type={section.model} />
                <span className="clip">{t(section.title)}</span>
                <small>
                  {section.group === "log" || hasData(card)
                    ? t(GROUPS[section.group])
                    : t("No data yet")}
                </small>
              </label>
              <button
                type="button"
                className="icon-button"
                aria-label={`${t("Move")}: ${t(section.title)}, ${index + 1}/${sections.length}`}
                onPointerDown={(event) => onPointerDown(event, index)}
                onPointerMove={onPointerMove}
                onPointerUp={onDrop}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(event) => {
                  const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
                  if (!step || drag) return;
                  event.preventDefault();
                  move(index, index + step);
                }}
              >
                <GripVertical size={20} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="button quiet"
        disabled={!isChanged}
        onClick={() => saveLayout({ order: [], show: [], hide: [] })}
      >
        {t("Reset to default")}
      </button>
    </>
  );
}
