import { Link } from "react-router";
import { Pencil } from "lucide-react";
import { t } from "../i18n";
import { useSession } from "../session";
import type { Timeline as TimelineData, TimelineEvent } from "../types";
import { NextIcon, PreviousIcon, Stepper, Tags, TypeIcon } from "./ui";

function Event({ event }: { event: TimelineEvent }) {
  const { can } = useSession();
  return (
    <li>
      <time>{event.time}</time>
      <TypeIcon type={event.type} />
      <div className="event">
        <p>{event.event || event.details[0]}</p>
        <p className="facts">
          {(event.event ? event.details : event.details.slice(1)).map(
            (detail) => (
              <span key={detail}>{detail}</span>
            ),
          )}
          {event.duration && (
            <span>
              {t("Duration: %(duration)s", { duration: event.duration })}
            </span>
          )}
          {event.since_previous && (
            <span>
              {t("%(since)s since previous", { since: event.since_previous })}
            </span>
          )}
          <span>{event.since}</span>
        </p>
        {event.tags.length > 0 && <Tags tags={event.tags} />}
      </div>
      {can(`core.change_${event.type}`) && (
        <Link
          className="icon-button"
          to={event.edit_path}
          aria-label={`${t("Edit")}: ${event.event || event.details[0]}`}
        >
          <Pencil size={18} />
        </Link>
      )}
    </li>
  );
}

/** What happened on a day, from the last event to the first. */
export function Timeline({ data }: { data: TimelineData }) {
  return (
    <section className="timeline">
      <Stepper
        previous={
          <Link
            className="icon-button"
            to={`?date=${data.previous}`}
            aria-label={t("Previous")}
          >
            <PreviousIcon />
          </Link>
        }
        next={
          data.next && (
            <Link
              className="icon-button"
              to={`?date=${data.next}`}
              aria-label={t("Next")}
            >
              <NextIcon />
            </Link>
          )
        }
      >
        <h2>{data.date_text}</h2>
      </Stepper>
      {data.events.length === 0 ? (
        <p className="state">{t("No events")}</p>
      ) : (
        <ol>
          {data.events.map((event, index) => (
            <Event key={index} event={event} />
          ))}
        </ol>
      )}
    </section>
  );
}
