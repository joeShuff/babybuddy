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
  Swatch,
  Tags,
  TypeIcon,
  useMedia,
} from "../components/ui";
import { t } from "../i18n";
import { isEntry, permission, type Column, type Resource } from "../resources";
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
        <Check size={18} aria-label={t("Yes")} />
      ) : (
        <X className="no" size={18} aria-label={t("No")} />
      );
    case "contents":
      return (
        <span className="facts">
          {row.wet && <span>{t("Wet")}</span>}
          {row.solid && <span>{t("Solid")}</span>}
        </span>
      );
    case "color":
      return (
        <span className="tag">
          <Swatch color={value} />
          {value}
        </span>
      );
    case "image":
      return value ? (
        <a href={value.url} target="_blank" rel="noreferrer">
          <img className="thumbnail" src={value.thumbnail} alt={t("Image")} />
        </a>
      ) : null;
    case "tags":
      return <Tags tags={value} />;
    default:
      return value;
  }
}

/** Whether there is nothing to show. */
function isEmpty(column: Column, row: any) {
  if (column.type === "contents") return !row.wet && !row.solid;
  const value = row[column.name];
  return !value || value.length === 0;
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
      className="filters"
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
        <button className="button">{t("Filter")}</button>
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

/** Rows of a few facts each. With one tap to change an entry. */
function Rows({
  resource,
  columns,
  rows,
  pathOf,
}: {
  resource: Resource;
  columns: Column[];
  rows: any[];
  pathOf: (row: any) => string | undefined;
}) {
  const [title, ...facts] = columns;
  return (
    <ul className="rows">
      {rows.map((row) => {
        const path = pathOf(row);
        const heading = (
          <>
            {row.picture && (
              <img className="avatar small" src={row.picture} alt="" />
            )}
            <Cell column={title} row={row} />
          </>
        );
        return (
          <li key={row.id}>
            <p className="row-title">
              {path ? <Link to={path}>{heading}</Link> : heading}
            </p>
            <div className="facts">
              {facts
                .filter((column) => !column.minor && !isEmpty(column, row))
                .map((column) => (
                  <span key={column.name}>
                    {column.type === "flag" ? (
                      t(column.label)
                    ) : (
                      <>
                        {column.labelled && `${t(column.label)} `}
                        <Cell column={column} row={row} />
                      </>
                    )}
                  </span>
                ))}
            </div>
            {row.notes && <p className="notes">{row.notes}</p>}
            {resource.path === "users" && path && (
              <Link
                className="icon-button"
                to={path.replace("edit/", "delete/")}
                aria-label={`${t("Delete")} ${row.name}`}
              >
                <Trash2 size={18} />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ListPage({ resource }: { resource: Resource }) {
  const { pathname, search } = useLocation();
  const { can, child } = useSession();
  const wide = useMedia("(min-width: 75rem)");
  const { data, error, reload } = useData<ListData>(pathname + search);
  const isFiltered = new URLSearchParams(search).has("filtered");
  const [showFilters, setShowFilters] = useState(isFiltered);

  const canAdd = can(permission(resource, "add"));
  // Timers are changed and deleted from their own page.
  const isTimer = resource.path === "timers";
  const canChange = !isTimer && can(permission(resource, "change"));
  const canDelete = !isTimer && can(permission(resource, "delete"));
  const columns = resource.columns.filter(
    (column) => column.type !== "child" || !data?.unique_child,
  );

  const query = isEntry(resource) && child ? `?child=${child.slug}` : "";
  /** The page to change an entry, or its own page if it has one. */
  const pathOf = (row: any) => {
    const base = `/${resource.path}/${row[resource.key ?? "id"]}/`;
    if (resource.editPath && resource.path !== "users") return base;
    return canChange ? base + (resource.editPath ?? "") : undefined;
  };

  return (
    <>
      <PageHeader title={t(resource.title)}>
        {data && (
          <button
            className="icon-button"
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            aria-label={t("Filters")}
          >
            <ListFilter size={20} />
          </button>
        )}
        {canAdd && resource.path === "feedings" && (
          <Link className="button" to={`/feedings/bottle/add/${query}`}>
            <Plus size={18} aria-hidden="true" />
            {t("Bottle")}
          </Link>
        )}
        {canAdd && (
          <Link
            className="button primary"
            to={`/${resource.path}/add/${query}`}
          >
            <Plus size={18} aria-hidden="true" />
            {t("Add")}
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
      ) : !wide ? (
        <Rows
          resource={resource}
          columns={columns}
          rows={data.rows}
          pathOf={pathOf}
        />
      ) : (
        <table className="list">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.name}>{t(column.label)}</th>
              ))}
              {(canChange || canDelete) && (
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
                  {columns.map((column) => {
                    const content = <Cell column={column} row={row} />;
                    // Entries with a page of their own link to it.
                    const isLink =
                      resource.editPath &&
                      ["name", "first_name"].includes(column.name) &&
                      resource.path !== "users";
                    return (
                      <td key={column.name}>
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
                  {(canChange || canDelete) && (
                    <td className="row-actions">
                      {canChange && (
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
    </>
  );
}
