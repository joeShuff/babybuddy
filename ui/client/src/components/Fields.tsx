import { useId, useState } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { t } from "../i18n";
import type { Errors, Field, Form, Tag } from "../types";
import { Html, Swatch } from "./ui";

/** The key the Django pages use, so both remember the same choice. */
const ADVANCED_KEY = "advancedForm";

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

function Input({ field, id }: { field: Field; id: string }) {
  const { autocomplete, maxlength, ...attrs } = field.attrs;
  const common = {
    id,
    name: field.name,
    required: field.required,
    disabled: field.disabled,
    defaultValue: field.value,
  };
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
  errors,
}: {
  field: Field;
  errors?: string[];
}) {
  const id = useId();
  if (field.type === "hidden") {
    return <input type="hidden" name={field.name} value={field.value} />;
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
    <div className="field" data-invalid={errors ? "" : undefined}>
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

/** All fields of a form, in the layout set by the server. */
export function Fields({ form, errors }: { form: Form; errors: Errors }) {
  const [advanced, setAdvanced] = useState(
    () => localStorage.getItem(ADVANCED_KEY) === "open",
  );

  return form.fieldsets.map((fieldset, index) => {
    const fields = fieldset.fields.map((field) => (
      <FormField key={field.name} field={field} errors={errors[field.name]} />
    ));
    if (fieldset.layout === "choices") {
      return (
        <fieldset key={index} className="choices">
          <legend>{fieldset.label}</legend>
          {fields}
        </fieldset>
      );
    }
    if (fieldset.layout === "advanced") {
      return (
        <details
          key={index}
          open={advanced || fieldset.fields.some((field) => errors[field.name])}
          onToggle={(event) => {
            setAdvanced(event.currentTarget.open);
            localStorage.setItem(
              ADVANCED_KEY,
              event.currentTarget.open ? "open" : "closed",
            );
          }}
        >
          <summary>{t("Advanced Fields")}</summary>
          {fields}
        </details>
      );
    }
    return <div key={index}>{fields}</div>;
  });
}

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
