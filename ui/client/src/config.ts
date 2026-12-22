interface Config {
  /** Path of the Django site, e.g. "/". */
  root: string;
  /** Path of this app, e.g. "/ui/". */
  base: string;
  /** Path of the JSON version of the pages, e.g. "/ui/api/". */
  api: string;
}

export const config: Config & { logo: string } = {
  ...JSON.parse(document.getElementById("config")!.textContent!),
  logo: document.getElementById("root")!.dataset.logo,
};
