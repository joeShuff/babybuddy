import { useEffect, useState } from "react";

/** A running clock, counting from an ISO time. */
export function Elapsed({ start }: { start: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [start]);

  const total = Math.max(0, Math.floor((now - Date.parse(start)) / 1000));
  const hours = Math.floor(total / 3600);
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <span className="elapsed">
      {hours > 0 && `${hours}:`}
      {hours > 0 ? pad(Math.floor(total / 60) % 60) : Math.floor(total / 60)}:
      {pad(total % 60)}
    </span>
  );
}
