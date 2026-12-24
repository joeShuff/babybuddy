import { Link, useLocation, useNavigate } from "react-router";
import { Plus, Trash2 } from "lucide-react";
import type { Result } from "../api";
import { EntryForm } from "../components/EntryForm";
import { PageHeader, PageState } from "../components/ui";
import { t } from "../i18n";
import { isEntry, permission, type Resource } from "../resources";
import { useData, useSession } from "../session";
import type { Child, FormPayload } from "../types";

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

/** Pick what was given, to start from the last time. */
function MedicationPicker({ child }: { child: Child }) {
  const query = `?child=${child.slug}`;
  return (
    <div className="narrow">
      <PageHeader
        title={t("Add a Medication Entry")}
        back={{ path: "/medication/", label: t("Medication") }}
      />
      <ul className="picker">
        {child.habits!.medications.map((medication) => (
          <li key={medication.id}>
            {/* Going back skips the picker. */}
            <Link to={`${query}&like=${medication.id}`} replace>
              <strong>{medication.name}</strong>
              <span className="dose">{medication.dosage}</span>
              <small>
                {medication.since}
                {medication.next && (
                  <b>
                    {t("Next dose at %(next_time)s", {
                      next_time: medication.next,
                    })}
                  </b>
                )}
              </small>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="button" to={`${query}&new=1`} replace>
        <Plus size={18} aria-hidden="true" />
        {t("Something else")}
      </Link>
    </div>
  );
}

/** Add or update an entry. */
export function FormPage(props: { resource: Resource; title?: string }) {
  const { pathname, search } = useLocation();
  const { session, child: current } = useSession();
  const params = new URLSearchParams(search);
  const isNew = pathname.endsWith("/add/") || pathname.endsWith("/add");
  const child =
    session.children.find((item) => item.slug === params.get("child")) ??
    current;

  if (isNew && isEntry(props.resource) && child && !params.has("child")) {
    params.set("child", child.slug);
  }
  if (
    isNew &&
    props.resource.model === "medication" &&
    child?.habits?.medications.length &&
    !params.has("like") &&
    !params.has("new")
  ) {
    return <MedicationPicker child={child} />;
  }
  const path = `${pathname}${params.size ? `?${params}` : ""}`;
  // Start over when moving from one form to another.
  return <EntryPage key={path} {...props} path={path} isNew={isNew} />;
}

function EntryPage({
  resource,
  title,
  path,
  isNew,
}: {
  resource: Resource;
  title?: string;
  path: string;
  isNew: boolean;
}) {
  const { pathname, state, key } = useLocation();
  const navigate = useNavigate();
  const { can, announce, refresh } = useSession();
  const { data, error, reload } = useData<FormPayload>(path);
  if (!data?.form) return <PageState error={error} reload={reload} />;

  const list = `/${resource.path}/`;
  const heading = data.object
    ? resource.update
      ? t(resource.update)
      : `${t("Update")} ${data.object}`
    : t(title ?? resource.add);
  // After an entry it goes on where it was opened. Others have their own page.
  const entry = isEntry(resource) && {
    onMessages: (result: Result) => announce(result, resource.path),
    onSuccess: async () => {
      await refresh();
      if (key === "default") navigate("/dashboard/");
      else navigate(-1);
    },
  };

  return (
    <div className="narrow">
      <PageHeader
        title={heading}
        back={{ path: list, label: t(resource.title) }}
      >
        {!isNew && isEntry(resource) && can(permission(resource, "delete")) && (
          <Link
            className="icon-button"
            to={`${pathname.replace(/\/$/, "")}/delete/`}
            aria-label={t("Delete")}
          >
            <Trash2 size={20} />
          </Link>
        )}
      </PageHeader>
      {data.locked && (
        <div className="alert">
          <p>{t("User locked.")}</p>
          <Link className="button" to={pathname.replace("edit", "unlock")}>
            {t("Unlock")}
          </Link>
        </div>
      )}
      <EntryForm
        form={data.form}
        path={path}
        resource={resource.path}
        isNew={isNew}
        initialErrors={state?.errors}
        submitLabel={
          resource.model === "timer" && isNew ? t("Start") : t("Save")
        }
        {...entry}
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
  const { data, error, reload } = useData<FormPayload>(pathname);
  if (!data?.form) return <PageState error={error} reload={reload} />;

  const list = `/${resource.path}/`;
  const question =
    action === "Delete"
      ? "Are you sure you want to delete %(name)s?"
      : "Are you sure you want to unlock %(name)s?";

  return (
    <div className="narrow">
      <PageHeader
        title={t(action)}
        back={{ path: list, label: t(resource.title) }}
      />
      <p className="lead">{t(question, { name: data.object! })}</p>
      {!!data.items && (
        <p>
          {t("Items Tagged")}: {data.items}
        </p>
      )}
      {resource.path === "children" && (
        <p>
          {t("To confirm this action. Type the full name of the child below.")}
        </p>
      )}
      <EntryForm
        key={pathname}
        form={data.form}
        path={pathname}
        submitLabel={t(action)}
        danger
      >
        <CancelLink path={list} />
      </EntryForm>
    </div>
  );
}
