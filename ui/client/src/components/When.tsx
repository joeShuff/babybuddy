import { useId, useRef, useState } from "react";
import { shortDuration } from "../duration";
import { t } from "../i18n";
import type { Errors, Field } from "../types";
import { FieldErrors } from "./Fields";

/*
 * Times are in the time zone of the person's settings, which can differ from that
 * of the device. So they are only moved, starting at the time the server sent.
 */
const MINUTE = 60000;
const parse = (value: string) => Date.parse(`${value}Z`);
const format = (time: number) => new Date(time).toISOString().slice(0, 19);

/** Get the time now, given what it was when the form was opened. */
function useNow(initial: string) {
  const opened = useRef(Date.now());
  return () => parse(initial) + Date.now() - opened.current;
}

function TimeInput({
  field,
  id,
  value,
  onChange,
}: {
  field: Field;
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <>
      {/* The seconds matter to not overlap with the entry before it. */}
      <input type="hidden" name={field.name} value={value} />
      <input
        id={id}
        type="datetime-local"
        value={value.slice(0, 16)}
        required={field.required}
        disabled={field.disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </>
  );
}

function Chips({
  label,
  choices,
  onChoose,
}: {
  label: string;
  choices: { label: string; value: number; selected: boolean }[];
  onChoose: (value: number) => void;
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          className="chip"
          aria-pressed={choice.selected}
          onClick={() => onChoose(choice.value)}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}

/** One moment, by default now. */
export function Moment({
  field,
  isNew,
  errors,
}: {
  field: Field;
  isNew?: boolean;
  errors?: string[];
}) {
  const id = useId();
  const [value, setValue] = useState<string>(field.value);
  const [ago, setAgo] = useState<number | null>(0);
  const now = useNow(field.value);
  return (
    <div className="field when" data-invalid={errors ? "" : undefined}>
      <div className="line">
        <label htmlFor={id}>{field.label}</label>
        <TimeInput
          field={field}
          id={id}
          value={value}
          onChange={(time) => {
            setValue(time);
            setAgo(null);
          }}
        />
      </div>
      {isNew && field.value && (
        <Chips
          label={field.label}
          choices={[0, 5, 15, 30, 60].map((minutes) => ({
            value: minutes,
            label: minutes ? `−${shortDuration(minutes)}` : t("Now"),
            selected: ago === minutes,
          }))}
          onChoose={(minutes) => {
            setValue(format(now() - minutes * MINUTE));
            setAgo(minutes);
          }}
        />
      )}
      <FieldErrors errors={errors} />
    </div>
  );
}

/** How long the usual entries take, in minutes. */
const DURATIONS: Record<string, number[]> = {
  sleep: [30, 45, 60, 90, 120, 180],
  other: [5, 10, 15, 20, 30, 45],
};

/** From one time to another, or how long it took. */
export function Period({
  start,
  end,
  isNew,
  errors,
  resource,
}: {
  start: Field;
  end: Field;
  isNew?: boolean;
  errors: Errors;
  resource?: string;
}) {
  const id = useId();
  const [from, setFrom] = useState<string>(start.value);
  const [to, setTo] = useState<string>(end.value);
  const minutes =
    from && to ? Math.round((parse(to) - parse(from)) / MINUTE) : 0;
  return (
    <div
      className="field when"
      data-invalid={errors.start || errors.end ? "" : undefined}
    >
      {isNew && (
        <>
          <p className="line">
            <span className="label">{t("Duration")}</span>
            {minutes > 0 && <b className="dose">{shortDuration(minutes)}</b>}
          </p>
          <Chips
            label={t("Duration")}
            choices={(DURATIONS[resource!] ?? DURATIONS.other).map((value) => ({
              value,
              label: shortDuration(value),
              selected: value === minutes,
            }))}
            onChoose={(value) => setFrom(format(parse(to) - value * MINUTE))}
          />
        </>
      )}
      <div className="line">
        <label htmlFor={`${id}-start`}>{start.label}</label>
        <TimeInput
          field={start}
          id={`${id}-start`}
          value={from}
          onChange={setFrom}
        />
      </div>
      <FieldErrors errors={errors.start} />
      <div className="line">
        <label htmlFor={`${id}-end`}>{end.label}</label>
        <TimeInput field={end} id={`${id}-end`} value={to} onChange={setTo} />
      </div>
      <FieldErrors errors={errors.end} />
    </div>
  );
}
