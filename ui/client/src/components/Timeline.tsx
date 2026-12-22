import { Link } from "react-router";
import { t } from "../i18n";
import type { Timeline as TimelineData } from "../types";
import { NextIcon, PreviousIcon, Stepper, Tags, TypeIcon } from "./ui";

export function Timeline({ data }: { data: TimelineData }) {
  const days = (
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
  );

  return (
    <section className="timeline">
      {days}
      {data.events.length === 0 ? (
        <p className="state">{t("No events")}</p>
      ) : (
        <>
          <ol>
            {data.events.map((event, index) => (
              <li key={index} data-stage={event.stage}>
                <time title={event.since}>{event.time}</time>
                <TypeIcon type={event.type} size={18} />
                <div className="event">
                  {event.event && <strong>{event.event}</strong>}
                  {event.details.map((detail, detailIndex) => (
                    <p key={detailIndex}>{detail}</p>
                  ))}
                  <small>
                    {[
                      event.since,
                      event.duration &&
                        t("Duration: %(duration)s", {
                          duration: event.duration,
                        }),
                      event.since_previous &&
                        t("%(since)s since previous", {
                          since: event.since_previous,
                        }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  {event.tags.length > 0 && <Tags tags={event.tags} />}
                </div>
                <Link className="edit" to={event.edit_path}>
                  {t("Edit")}
                </Link>
              </li>
            ))}
          </ol>
          {days}
        </>
      )}
    </section>
  );
}
