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
  onSuccess,
  children,
}: {
  form: Form;
  path: string;
  submitLabel: string;
  danger?: boolean;
  onSuccess?: (result: Result) => void;
  children?: ReactNode;
}) {
  const { submit, busy } = useSubmit();
  const [errors, setErrors] = useState<Errors>({});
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
        const result = await submit(path, body, onSuccess);
        setErrors(result?.errors ?? {});
      }}
    >
      <FormErrors errors={errors} />
      <Fields form={form} errors={errors} />
      <div className="form-actions">
        <button
          className={`button ${danger ? "danger" : "primary"}`}
          disabled={busy}
        >
          {busy && <span className="spinner small" />}
          {submitLabel}
        </button>
        {children}
      </div>
    </form>
  );
}
