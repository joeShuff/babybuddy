import { useLocation } from "react-router";
import { ChildHeader } from "../components/ChildHeader";
import { Timeline } from "../components/Timeline";
import { PageHeader, PageState } from "../components/ui";
import { t } from "../i18n";
import { useData } from "../session";
import type { Child, Timeline as TimelineData } from "../types";

export function ChildTimelinePage() {
  const { pathname, search } = useLocation();
  const { data, error, reload } = useData<TimelineData & { child: Child }>(
    pathname + search,
  );
  if (!data) return <PageState error={error} reload={reload} />;
  return (
    <>
      <ChildHeader child={data.child} title={t("Timeline")} />
      <Timeline data={data} />
    </>
  );
}

export function TimelinePage() {
  const { search } = useLocation();
  const { data, error, reload } = useData<TimelineData>(`/timeline/${search}`);
  if (!data) return <PageState error={error} reload={reload} />;
  return (
    <>
      <PageHeader title={t("Timeline")} />
      <Timeline data={data} />
    </>
  );
}
