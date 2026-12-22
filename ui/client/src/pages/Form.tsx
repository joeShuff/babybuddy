import { Link, useLocation, useNavigate, useParams } from "react-router";
import { EntryForm } from "../components/EntryForm";
import { PageHeader, PageState } from "../components/ui";
import { t } from "../i18n";
import type { Resource } from "../resources";
import { useData } from "../session";
import type { FormPayload } from "../types";

/** Go back to where the form was opened from, or to `path`. */
export function CancelLink({ path }: { path: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Link
      className="button quiet"
      to={path}
      onClick={(event) => {
        if (location.key !== "default") {
          event.preventDefault();
          navigate(-1);
        }
      }}
    >
      {t("Cancel")}
    </Link>
  );
}

/** Add or update an entry. */
export function FormPage({
  resource,
  title,
}: {
  resource: Resource;
  title?: string;
}) {
  const { pathname, search } = useLocation();
  const path = pathname + search;
  const { data, error, reload } = useData<FormPayload>(path);
  if (!data?.form) return <PageState error={error} reload={reload} />;

  const list = `/${resource.path}/`;
  const heading = data.object
    ? resource.update
      ? t(resource.update)
      : `${t("Update")} ${data.object}`
    : t(title ?? resource.add);

  return (
    <div className="narrow" data-type={resource.model}>
      <PageHeader
        title={heading}
        back={{ path: list, label: t(resource.title) }}
      />
      {data.locked && (
        <div className="alert">
          <p>{t("User locked.")}</p>
          <Link
            className="button danger"
            to={pathname.replace("edit", "unlock")}
          >
            {t("Unlock")}
          </Link>
        </div>
      )}
      <EntryForm
        // Start over when moving from one form to another.
        key={path}
        form={data.form}
        path={path}
        submitLabel={
          resource.model === "timer" && !data.object ? t("Start") : t("Submit")
        }
      >
        <CancelLink path={list} />
      </EntryForm>
    </div>
  );
}

/** Confirm an action on an entry, such as deleting it. */
export function ConfirmPage({
  resource,
  action = "Delete",
}: {
  resource: Resource;
  action?: "Delete" | "Unlock";
}) {
  const { pathname } = useLocation();
  const params = useParams();
  const { data, error, reload } = useData<FormPayload>(pathname);
  if (!data?.form) return <PageState error={error} reload={reload} />;

  const list = `/${resource.path}/`;
  const question =
    action === "Delete"
      ? "Are you sure you want to delete %(name)s?"
      : "Are you sure you want to unlock %(name)s?";

  return (
    <div className="narrow" data-type={resource.model}>
      <PageHeader
        title={`${t(action)} ${data.object}`}
        back={{ path: list, label: t(resource.title) }}
      />
      <div className="panel">
        <p className="lead">{t(question, { name: data.object! })}</p>
        {!!data.items && (
          <p>
            {t("Items Tagged")}: <strong>{data.items}</strong>
          </p>
        )}
        {resource.path === "children" && (
          <p>
            {t(
              "To confirm this action. Type the full name of the child below.",
            )}
          </p>
        )}
        <EntryForm
          key={params.id}
          form={data.form}
          path={pathname}
          submitLabel={t(action)}
          danger
        >
          <CancelLink path={list} />
        </EntryForm>
      </div>
    </div>
  );
}
