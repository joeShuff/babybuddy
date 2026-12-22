import { Link, useLocation } from "react-router";
import { Pencil, Trash2 } from "lucide-react";
import { PageHeader, PageState, Tags, TypeIcon } from "../components/ui";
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
        <Tags tags={[tag]} />
        {can("core.change_tag") && (
          <Link className="button" to={`${pathname}edit`}>
            <Pencil size={18} aria-hidden="true" />
            {t("Edit")}
          </Link>
        )}
        {can("core.delete_tag") && (
          <Link className="button danger" to={`${pathname}delete/`}>
            <Trash2 size={18} aria-hidden="true" />
            {t("Delete")}
          </Link>
        )}
      </PageHeader>
      {(
        [
          ["Tagged Activities", activities],
          ["Tagged Measurements", measurements],
        ] as const
      ).map(([title, items]) => (
        <section key={title}>
          <h2>{t(title)}</h2>
          <ul className="link-grid">
            {items.map(({ path, count }) => {
              const resource = byPath[path.replaceAll("/", "")];
              return (
                <li key={path}>
                  <Link to={`${path}?tag=${tag.id}&filtered=1`}>
                    <TypeIcon type={resource.model} />
                    {t(resource.title)}
                    <span className="count">{count}</span>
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
