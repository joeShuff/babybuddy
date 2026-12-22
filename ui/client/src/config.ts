const root = document.getElementById("root")!;

interface Config {
  /** Path of the Django site, e.g. "/". */
  root: string;
  /** Path of this app, e.g. "/ui/". */
  base: string;
  /** Path of the JSON version of the pages, e.g. "/ui/api/". */
  api: string;
  locale: string;
  /** Only set on the pages for people who are not signed in. */
  csrf: string | null;
}

export const config: Config & { graphScript: string; logo: string } = {
  ...JSON.parse(document.getElementById("config")!.textContent!),
  graphScript: root.dataset.graphScript,
  logo: root.dataset.logo,
};
