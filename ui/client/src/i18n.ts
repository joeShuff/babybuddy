declare global {
  interface Window {
    BABY_BUDDY_CATALOG?: Record<string, string>;
  }
}

/**
 * Translate a string from the Django catalog, e.g. t("%(n)s ago", { n: 1 }).
 */
export function t(
  text: string,
  values: Record<string, string | number> = {},
): string {
  const translated = window.BABY_BUDDY_CATALOG?.[text] ?? text;
  return translated.replace(/%\((\w+)\)s/g, (match, name) =>
    name in values ? String(values[name]) : match,
  );
}
