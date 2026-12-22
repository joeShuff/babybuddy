import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Check,
  ChevronsLeft,
  ChevronsRight,
  ListFilter,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { FormField } from "../components/Fields";
import {
  NextIcon,
  PageHeader,
  PageState,
  PreviousIcon,
  Tags,
  TypeIcon,
} from "../components/ui";
import { t } from "../i18n";
import { permission, type Column, type Resource } from "../resources";
import { useData, useSession } from "../session";
import type { Field } from "../types";

interface ListData {
  rows: any[];
  filters: Field[];
  unique_child: boolean;
  page: number;
  pages: number;
}

function Cell({ column, row }: { column: Column; row: any }) {
  const value = row[column.name];
  switch (column.type) {
    case "child":
      return value ? (
        <Link to={`/children/${value.slug}/`}>{value.name}</Link>
      ) : null;
    case "flag":
      return value ? (
        <Check className="yes" size={18} aria-label={t("Yes")} />
      ) : (
        <X className="no" size={18} aria-label={t("No")} />
      );
    case "contents":
      return (
        <span className="contents">
          {row.wet && <span title={t("Wet")}>💧</span>}
          {row.solid && <span title={t("Solid")}>💩</span>}
        </span>
      );
    case "color":
      return (
        <span className="swatch">
          <span style={{ backgroundColor: value }} />
          {value}
        </span>
      );
    case "image":
      return value ? (
        <a href={value.url} target="_blank" rel="noreferrer">
          <img className="thumbnail" src={value.thumbnail} alt="" />
        </a>
      ) : null;
    case "tags":
      return <Tags tags={value} />;
    default:
      return value;
  }
}

/** Whether a cell takes up space when a row is shown as a card. */
function isEmpty(column: Column, row: any) {
  if (column.type === "contents") return !row.wet && !row.solid;
  const value = row[column.name];
  return column.type === "flag"
    ? !value
    : !value?.length &&
        !value?.slug &&
        !value?.url &&
        typeof value !== "number";
}

function Filters({
  fields,
  onClose,
}: {
  fields: Field[];
  onClose: () => void;
}) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);

  return (
    <form
      key={search}
      className="filters panel"
      onSubmit={(event) => {
        event.preventDefault();
        const query = new URLSearchParams({ filtered: "1" });
        new FormData(event.currentTarget).forEach((value, name) => {
          if (value && value !== "unknown") query.set(name, String(value));
        });
        navigate(`${pathname}?${query}`);
      }}
    >
      {fields.map((field) => (
        <FormField
          key={field.name}
          field={{ ...field, value: params.get(field.name) ?? field.value }}
        />
      ))}
      <div className="form-actions">
        <button className="button primary">{t("Filter")}</button>
        <Link className="button quiet" to={pathname} onClick={onClose}>
          {t("Reset")}
        </Link>
      </div>
    </form>
  );
}

function Pagination({ page, pages }: { page: number; pages: number }) {
  const { pathname, search } = useLocation();
  if (pages < 2) return null;
  const to = (number: number) => {
    const params = new URLSearchParams(search);
    params.set("page", String(number));
    return `${pathname}?${params}`;
  };
  const numbers = [-2, -1, 0, 1, 2]
    .map((offset) => page + offset)
    .filter((number) => number > 0 && number <= pages);

  return (
    <nav className="pagination" aria-label={t("Page")}>
      {page > 1 && (
        <>
          <Link to={to(1)} aria-label={t("First")}>
            <ChevronsLeft className="flip" />
          </Link>
          <Link to={to(page - 1)} aria-label={t("Previous")}>
            <PreviousIcon />
          </Link>
        </>
      )}
      {numbers.map((number) => (
        <Link
          key={number}
          to={to(number)}
          aria-current={number === page ? "page" : undefined}
        >
          {number}
        </Link>
      ))}
      {page < pages && (
        <>
          <Link to={to(page + 1)} aria-label={t("Next")}>
            <NextIcon />
          </Link>
          <Link to={to(pages)} aria-label={t("Last")}>
            <ChevronsRight className="flip" />
          </Link>
        </>
      )}
    </nav>
  );
}

export function ListPage({ resource }: { resource: Resource }) {
  const { pathname, search } = useLocation();
  const { can } = useSession();
  const { data, error, reload } = useData<ListData>(pathname + search);
  const isFiltered = new URLSearchParams(search).has("filtered");
  const [showFilters, setShowFilters] = useState(isFiltered);

  const canAdd = can(permission(resource, "add"));
  const canChange = can(permission(resource, "change"));
  // Timers are deleted from their own page.
  const canDelete =
    resource.path !== "timers" && can(permission(resource, "delete"));
  const showEdit = resource.path !== "timers" && canChange;
  const columns = resource.columns.filter(
    (column) => column.type !== "child" || !data?.unique_child,
  );

  return (
    <div data-type={resource.model}>
      <PageHeader title={t(resource.title)}>
        {data && (
          <button
            className="button quiet"
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            aria-label={t("Filters")}
          >
            <ListFilter size={18} aria-hidden="true" />
            <span className="button-label">{t("Filters")}</span>
          </button>
        )}
        {canAdd && resource.path === "feedings" && (
          <Link className="button" to="/feedings/bottle/add/">
            <Plus size={18} aria-hidden="true" />
            {t("Bottle Feeding")}
          </Link>
        )}
        {canAdd && (
          <Link className="button primary" to={`/${resource.path}/add/`}>
            <Plus size={18} aria-hidden="true" />
            {t(resource.path === "timers" ? resource.add : resource.singular)}
          </Link>
        )}
      </PageHeader>

      {data && showFilters && (
        <Filters fields={data.filters} onClose={() => setShowFilters(false)} />
      )}

      {!data ? (
        <PageState error={error} reload={reload} />
      ) : !data.rows.length ? (
        <div className="state">
          <TypeIcon type={resource.model} size={32} />
          <p>{t(resource.empty)}</p>
        </div>
      ) : (
        <table className="list">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.name}>{t(column.label)}</th>
              ))}
              {(showEdit || canDelete) && (
                <th>
                  <span className="visually-hidden">{t("Actions")}</span>
                </th>
              )}
            </tr>
          </thead>
          {data.rows.map((row) => {
            const path = `/${resource.path}/${row[resource.key ?? "id"]}/`;
            return (
              <tbody key={row.id}>
                <tr>
                  {columns.map((column, index) => {
                    const content = <Cell column={column} row={row} />;
                    const isLink =
                      resource.detail !== undefined &&
                      (column.name === "name" || column.name === "first_name");
                    return (
                      <td
                        key={column.name}
                        data-label={index ? t(column.label) : undefined}
                        data-empty={isEmpty(column, row) ? "" : undefined}
                      >
                        {column.name === "first_name" && row.picture && (
                          <img
                            className="avatar small"
                            src={row.picture}
                            alt=""
                          />
                        )}
                        {isLink ? <Link to={path}>{content}</Link> : content}
                      </td>
                    );
                  })}
                  {(showEdit || canDelete) && (
                    <td className="row-actions">
                      {showEdit && (
                        <Link
                          className="icon-button"
                          to={path + (resource.editPath ?? "")}
                          aria-label={`${t("Edit")} ${row.name}`}
                        >
                          <Pencil size={18} />
                        </Link>
                      )}
                      {canDelete && (
                        <Link
                          className="icon-button"
                          to={`${path}delete/`}
                          aria-label={`${t("Delete")} ${row.name}`}
                        >
                          <Trash2 size={18} />
                        </Link>
                      )}
                    </td>
                  )}
                </tr>
                {row.notes && (
                  <tr className="row-notes">
                    <td colSpan={columns.length + 1}>{row.notes}</td>
                  </tr>
                )}
              </tbody>
            );
          })}
        </table>
      )}
      {data && <Pagination page={data.page} pages={data.pages} />}
    </div>
  );
}
