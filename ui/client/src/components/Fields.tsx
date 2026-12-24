import { useId, useRef, useState } from "react";
import { ChevronDown, Minus, Plus, X } from "lucide-react";
import { t } from "../i18n";
import { useSession } from "../session";
import type { Errors, Field, Form, Tag } from "../types";
import { Html, Swatch } from "./ui";
import { Moment, Period } from "./When";

function TagsInput({ field, id }: { field: Field; id: string }) {
  const [tags, setTags] = useState<Tag[]>(field.value);
  const [text, setText] = useState("");
  const suggestions = field.suggestions ?? [];
  const isUsed = (name: string) => tags.some((tag) => tag.name === name);

  const add = () => {
    // The server splits tags on commas and quotes.
    const name = text.replace(/[",]/g, "").trim();
    if (name && !isUsed(name)) {
      const known = suggestions.find((tag) => tag.name === name);
      setTags([...tags, known ?? { name, color: "" }]);
    }
    setText("");
  };

  return (
    <div className="tags-input">
      <input
        type="hidden"
        name={field.name}
        value={tags.map((tag) => `"${tag.name}"`).join(",")}
      />
      {tags.length > 0 && (
        <div className="tags">
          {tags.map((tag) => (
            <button
              key={tag.name}
              type="button"
              className="tag"
              onClick={() => setTags(tags.filter((other) => other !== tag))}
              aria-label={`${t("Delete")} ${tag.name}`}
            >
              <Swatch color={tag.color} />
              {tag.name}
              <X size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <div className="input-row">
        <input
          id={id}
          type="text"
          list={`${id}-list`}
          placeholder={t("Tag name")}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="button" onClick={add}>
          {t("Add")}
        </button>
        <datalist id={`${id}-list`}>
          {suggestions.map((tag) => (
            <option key={tag.name} value={tag.name} />
          ))}
        </datalist>
      </div>
      {suggestions.some((tag) => !isUsed(tag.name)) && (
        <div className="tags">
          <small>{t("Recently used:")}</small>
          {suggestions
            .filter((tag) => !isUsed(tag.name))
            .slice(0, 5)
            .map((tag) => (
              <button
                key={tag.name}
                type="button"
                className="tag"
                onClick={() => setTags([...tags, tag])}
              >
                <Swatch color={tag.color} />
                {tag.name}
                <Plus size={14} aria-hidden="true" />
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

function RadioGroup({ field, label }: { field: Field; label: string }) {
  return (
    <div className="pills" role="radiogroup" aria-labelledby={label}>
      {field.choices!.map((choice) => {
        // A required choice does not need a way to clear it.
        if (choice.value === "" && field.required) return null;
        return (
          <label key={choice.value} className="pill">
            <input
              type="radio"
              name={field.name}
              value={choice.value}
              defaultChecked={choice.value === field.value}
              required={field.required}
            />
            {choice.picture && (
              <img className="avatar small" src={choice.picture} alt="" />
            )}
            <span>{choice.value === "" ? t("None") : choice.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function FileInput({ field, id }: { field: Field; id: string }) {
  return (
    <div className="file-input">
      {field.value && (
        <>
          <a href={field.value.url} target="_blank" rel="noreferrer">
            <img src={field.value.url} alt={field.value.name} />
          </a>
          {!field.required && (
            <label className="check">
              <input type="checkbox" name={`${field.name}-clear`} />
              {t("Delete")}
            </label>
          )}
        </>
      )}
      <input id={id} type="file" name={field.name} accept="image/*" />
    </div>
  );
}

/** A number that is usually close to the one it starts with. */
function Amount({ field, id }: { field: Field; id: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { child } = useSession();
  const usual = Number(child?.habits?.feeding.bottle?.amount) || 100;
  const change = (direction: number) => {
    const element = input.current!;
    const value = Number(element.value.replace(",", ".")) || 0;
    // Milliliters come in tens, ounces in halves.
    const step = (value || usual) >= 20 ? 10 : 0.5;
    element.value = String(Math.max(0, value + direction * step));
  };
  return (
    <span className="amount">
      <button
        type="button"
        className="chip"
        onClick={() => change(-1)}
        aria-label={t("Less")}
      >
        <Minus size={18} aria-hidden="true" />
      </button>
      <input
        ref={input}
        id={id}
        name={field.name}
        type="text"
        inputMode="decimal"
        required={field.required}
        defaultValue={field.value}
        onFocus={(event) => event.target.select()}
      />
      <button
        type="button"
        className="chip"
        onClick={() => change(1)}
        aria-label={t("More")}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    </span>
  );
}

function Input({ field, id }: { field: Field; id: string }) {
  const { autocomplete, maxlength, ...attrs } = field.attrs;
  const common = {
    id,
    name: field.name,
    required: field.required,
    disabled: field.disabled,
    defaultValue: field.value,
  };
  if (field.type === "number" && field.name === "amount") {
    return <Amount field={field} id={id} />;
  }
  switch (field.type) {
    case "tags":
      return <TagsInput field={field} id={id} />;
    case "file":
      return <FileInput field={field} id={id} />;
    case "textarea":
      return <textarea {...common} rows={Number(attrs.rows) || 4} />;
    case "select":
      return (
        <span className="select">
          <select {...common}>
            {field.choices!.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
          <ChevronDown size={20} aria-hidden="true" />
        </span>
      );
    default:
      return (
        <input
          {...common}
          {...attrs}
          type={field.type}
          maxLength={maxlength ? Number(maxlength) : undefined}
          autoComplete={autocomplete}
          inputMode={field.type === "number" ? "decimal" : undefined}
        />
      );
  }
}

export function FieldErrors({ errors }: { errors?: string[] }) {
  return errors?.map((error) => (
    <Html key={error} className="field-error" html={error} />
  ));
}

export function FormField({
  field,
  isNew,
  errors,
}: {
  field: Field;
  /** Whether it is for a new entry. */
  isNew?: boolean;
  errors?: string[];
}) {
  const id = useId();
  if (field.type === "hidden") {
    return <input type="hidden" name={field.name} value={field.value} />;
  }

  if (field.type === "datetime-local") {
    return <Moment field={field} isNew={isNew} errors={errors} />;
  }

  const help = field.help_text && (
    <Html className="help" html={field.help_text} />
  );
  if (field.type === "checkbox") {
    return (
      <div className="field">
        <label className="check">
          <input
            type="checkbox"
            name={field.name}
            defaultChecked={field.value}
          />
          {field.label}
        </label>
        {help}
        <FieldErrors errors={errors} />
      </div>
    );
  }

  const isGroup = field.type === "child" || field.type === "pills";
  return (
    <div
      className="field"
      data-type={field.type}
      data-invalid={errors ? "" : undefined}
    >
      <label id={`${id}-label`} htmlFor={isGroup ? undefined : id}>
        {field.label}
      </label>
      {isGroup ? (
        <RadioGroup field={field} label={`${id}-label`} />
      ) : (
        <Input field={field} id={id} />
      )}
      {help}
      <FieldErrors errors={errors} />
    </div>
  );
}

/** What is rarely filled in, besides what the server puts there. */
const EXTRA: Record<string, string[]> = {
  changes: ["color", "amount"],
  notes: ["tags"],
  "tummy-time": ["milestone"],
};

/** The order of the fields, where it is not that of the classic UI. */
const ORDER: Record<string, string[]> = {
  medication: ["child", "name", "dosage", "dosage_unit", "next_dose_interval"],
};

const isFilled = ({ type, value }: Field) =>
  type === "tags" ? value.length > 0 : !!value;

/**
 * All fields of a form: what to choose first, then when it was, and the rest
 * behind one tap.
 */
export function Fields({
  form,
  errors,
  resource,
  isNew,
}: {
  form: Form;
  errors: Errors;
  /** The path of the kind of entry. */
  resource?: string;
  isNew?: boolean;
}) {
  const { session } = useSession();
  const extra: Field[] = [];
  const times: Field[] = [];
  const main = form.fieldsets.map((fieldset, index) => {
    const fields = fieldset.fields.filter((field) => {
      if (
        fieldset.layout === "advanced" ||
        EXTRA[resource ?? ""]?.includes(field.name)
      ) {
        extra.push(field);
      } else if (resource && field.type === "datetime-local") {
        times.push(field);
      } else {
        return true;
      }
      return false;
    });
    if (!fields.length) return null;
    const order = ORDER[resource ?? ""];
    if (order) {
      fields.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    }
    if (fieldset.layout === "choices") {
      return (
        <fieldset key={index} className="choices">
          <legend>{fieldset.label}</legend>
          {fields.map((field) => (
            <label key={field.name} className="pill">
              <input
                type="checkbox"
                name={field.name}
                defaultChecked={field.value}
              />
              {field.label}
            </label>
          ))}
        </fieldset>
      );
    }
    return fields.map((field) =>
      // There is nothing to choose.
      field.type === "child" && resource && session.children.length === 1 ? (
        <input
          key={field.name}
          type="hidden"
          name={field.name}
          value={session.children[0].id}
        />
      ) : (
        <FormField
          key={field.name}
          // The label of what was given is enough.
          field={
            ["name", "dosage"].includes(field.name)
              ? { ...field, help_text: "" }
              : field
          }
          isNew={isNew}
          errors={errors[field.name]}
        />
      ),
    );
  });

  const start = times.find((field) => field.name === "start");
  const end = times.find((field) => field.name === "end");
  // Without a way to change them, there is nothing to open.
  const isHidden = extra.every((field) => field.type === "hidden");
  const extraFields = extra.map((field) => (
    <FormField
      key={field.name}
      field={field}
      isNew={isNew}
      errors={errors[field.name]}
    />
  ));

  return (
    <>
      {main}
      {start && end ? (
        <Period
          start={start}
          end={end}
          isNew={isNew && !form.fieldsets.some(hasTimer)}
          errors={errors}
          resource={resource}
        />
      ) : (
        times.map((field) => (
          <Moment
            key={field.name}
            field={field}
            isNew={isNew}
            errors={errors[field.name]}
          />
        ))
      )}
      {isHidden ? (
        extraFields
      ) : (
        <details
          open={extra.some((field) => isFilled(field) || errors[field.name])}
        >
          <summary>
            {extra
              .filter((field) => field.type !== "hidden")
              .map((field) => field.label)
              .join(", ")}
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          {extraFields}
        </details>
      )}
    </>
  );
}

/** The times of a timer are known. */
const hasTimer = ({ fields }: Form["fieldsets"][number]) =>
  fields.some((field) => field.name === "timer");

export function FormErrors({ errors }: { errors: Errors }) {
  if (!Object.keys(errors).length) return null;
  return (
    <div className="alert" role="alert">
      {errors.__all__ ? (
        <FieldErrors errors={errors.__all__} />
      ) : (
        t("Some fields have errors. See below for details.")
      )}
    </div>
  );
}
