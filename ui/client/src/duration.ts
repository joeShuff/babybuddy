const unit = (value: number, name: string) =>
  new Intl.NumberFormat(document.documentElement.lang, {
    style: "unit",
    unit: name,
    unitDisplay: "narrow",
  }).format(value);

/** Show minutes as short as possible, e.g. "5m", "1h 30m" or "2d 4h". */
export function shortDuration(minutes: number) {
  if (minutes < 60) return unit(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const parts: [number, string][] = days
    ? [
        [days, "day"],
        [hours % 24, "hour"],
      ]
    : [
        [hours, "hour"],
        [minutes % 60, "minute"],
      ];
  return parts
    .filter(([value]) => value)
    .map(([value, name]) => unit(value, name))
    .join(" ");
}
