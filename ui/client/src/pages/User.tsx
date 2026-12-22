import { useState } from "react";
import { useLocation } from "react-router";
import { EntryForm } from "../components/EntryForm";
import { FormErrors, FormField } from "../components/Fields";
import { PageHeader, PageState } from "../components/ui";
import { t } from "../i18n";
import { loadPage, useData, useSubmit } from "../session";
import type { Errors, Field, Form, FormPayload } from "../types";

function ApiKey({ value, reload }: { value: string; reload: () => void }) {
  const { pathname } = useLocation();
  const { submit, busy } = useSubmit();
  return (
    <section className="panel">
      <h2>{t("API")}</h2>
      <div className="field">
        <span>{t("Key")}</span>
        <code>{value}</code>
      </div>
      <button
        className="button danger"
        disabled={busy}
        onClick={() => {
          const body = new FormData();
          body.set("api_key_regenerate", "");
          submit(pathname, body, reload);
        }}
      >
        {t("Regenerate")}
      </button>
    </section>
  );
}

const DASHBOARD_FIELDS = [
  "dashboard_refresh_rate",
  "dashboard_hide_empty",
  "dashboard_hide_age",
];

export function UserSettingsPage() {
  const { pathname } = useLocation();
  const { data, error, reload } = useData<{
    user: Form;
    settings: Form;
    api_key: string;
  }>(pathname);
  const { submit, busy } = useSubmit();
  const [errors, setErrors] = useState<Errors>({});
  if (!data) return <PageState error={error} reload={reload} />;

  const all = [data.user, data.settings].flatMap((form) =>
    form.fieldsets.flatMap((fieldset) => fieldset.fields),
  );
  const isDashboard = (field: Field) => DASHBOARD_FIELDS.includes(field.name);
  const show = (fields: Field[]) =>
    fields.map((field) => (
      <FormField key={field.name} field={field} errors={errors[field.name]} />
    ));

  return (
    <div className="narrow">
      <PageHeader title={t("User Settings")} />
      <form
        className="entry-form"
        onSubmit={async (event) => {
          event.preventDefault();
          // Load everything again, as the language may have changed.
          const result = await submit(
            pathname,
            new FormData(event.currentTarget),
            () => loadPage(pathname),
          );
          setErrors(result?.errors ?? {});
        }}
      >
        <FormErrors errors={errors} />
        <section className="panel">
          <h2>{t("User Profile")}</h2>
          {show(all.filter((field) => !isDashboard(field)))}
        </section>
        <section className="panel">
          <h2>{t("Dashboard")}</h2>
          {show(all.filter(isDashboard))}
        </section>
        <div className="form-actions">
          <button className="button primary" disabled={busy}>
            {t("Submit")}
          </button>
        </div>
      </form>
      <ApiKey value={data.api_key} reload={reload} />
    </div>
  );
}

export function AddDevicePage() {
  const { pathname } = useLocation();
  const { data, error, reload } = useData<{ api_key: string; qr_code: string }>(
    pathname,
  );
  if (!data) return <PageState error={error} reload={reload} />;
  return (
    <div className="narrow">
      <PageHeader title={t("Add a device")} />
      <section className="panel">
        <h2>{t("Login QR code")}</h2>
        <div
          className="qr-code"
          dangerouslySetInnerHTML={{ __html: data.qr_code }}
        />
      </section>
      <ApiKey value={data.api_key} reload={reload} />
    </div>
  );
}

/** A page with a single form, that stays on the page when submitted. */
export function SettingsFormPage({ title }: { title: string }) {
  const { pathname } = useLocation();
  const { data, error, reload } = useData<FormPayload>(pathname);
  const [version, setVersion] = useState(0);
  if (!data?.form) return <PageState error={error} reload={reload} />;
  return (
    <div className="narrow">
      <PageHeader title={t(title)} />
      <EntryForm
        key={version}
        form={data.form}
        path={pathname}
        submitLabel={t("Submit")}
        onSuccess={async () => {
          await reload();
          setVersion(version + 1);
        }}
      />
    </div>
  );
}
