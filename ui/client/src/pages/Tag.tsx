import { Link, useLocation } from "react-router";
import { Pencil, Trash2 } from "lucide-react";
import { PageHeader, PageState, Swatch, TypeIcon } from "../components/ui";
import { t } from "../i18n";
import { byPath } from "../resources";
import { useData, useSession } from "../session";
import type { Tag } from "../types";

type Counts = { path: string; count: number }[];

export function TagPage() {
  const { pathname } = useLocation();
  const { can } = useSession();
  const { data, error, reload } = useData<{
    tag: Tag & { id: number };
    measurements: Counts;
    activities: Counts;
  }>(pathname);
  if (!data) return <PageState error={error} reload={reload} />;

  const { tag, measurements, activities } = data;
  return (
    <>
      <PageHeader title={tag.name} back={{ path: "/tags/", label: t("Tags") }}>
        <Swatch color={tag.color} />
        {can("core.change_tag") && (
          <Link
            className="icon-button"
            to={`${pathname}edit`}
            aria-label={t("Edit")}
          >
            <Pencil size={18} />
          </Link>
        )}
        {can("core.delete_tag") && (
          <Link
            className="icon-button"
            to={`${pathname}delete/`}
            aria-label={t("Delete")}
          >
            <Trash2 size={18} />
          </Link>
        )}
      </PageHeader>
      {(
        [
          ["Tagged Activities", activities],
          ["Tagged Measurements", measurements],
        ] as const
      ).map(([title, items]) => (
        <section key={title} className="record">
          <header>
            <h2>{t(title)}</h2>
          </header>
          <ul className="link-list">
            {items.map(({ path, count }) => {
              const resource = byPath[path.replaceAll("/", "")];
              return (
                <li key={path}>
                  <Link to={`${path}?tag=${tag.id}&filtered=1`}>
                    <TypeIcon type={resource.model} />
                    {t(resource.title)}
                    <span className="figure">{count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
