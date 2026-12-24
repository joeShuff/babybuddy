import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Result } from "../api";
import { useSubmit } from "../session";
import type { Errors, Form } from "../types";
import { Fields, FormErrors } from "./Fields";

/** A form that submits to the page at `path` and shows any errors. */
export function EntryForm({
  form,
  path,
  submitLabel,
  danger,
  resource,
  isNew,
  initialErrors = {},
  onSuccess,
  onMessages,
  children,
}: {
  form: Form;
  path: string;
  submitLabel: string;
  danger?: boolean;
  /** The path of the kind of entry. */
  resource?: string;
  isNew?: boolean;
  initialErrors?: Errors;
  onSuccess?: (redirect: string) => void;
  onMessages?: (result: Result) => void;
  children?: ReactNode;
}) {
  const { submit, busy } = useSubmit();
  const [errors, setErrors] = useState<Errors>(initialErrors);
  const element = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (Object.keys(errors).length) {
      element.current?.scrollIntoView({ block: "start" });
    }
  }, [errors]);

  return (
    <form
      ref={element}
      className="entry-form"
      onSubmit={async (event) => {
        event.preventDefault();
        const body = new FormData(event.currentTarget);
        const result = await submit(path, body, onSuccess, onMessages);
        setErrors(result?.errors ?? {});
      }}
    >
      <FormErrors errors={errors} />
      <Fields form={form} errors={errors} resource={resource} isNew={isNew} />
      <div className="form-actions">
        <button
          className={`button ${danger ? "danger" : "primary"}`}
          disabled={busy}
        >
          {submitLabel}
        </button>
        {children}
      </div>
    </form>
  );
}
