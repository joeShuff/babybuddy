import { useEffect, useRef, useState } from "react";

function useElapsed(seconds: number) {
  const started = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    started.current = Date.now() - seconds * 1000;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [seconds]);

  return started.current
    ? Math.max(0, Math.floor((now - started.current) / 1000))
    : seconds;
}

/** A running clock, counting from the given number of seconds. */
export function Elapsed({ seconds }: { seconds: number }) {
  const total = useElapsed(seconds);
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <span className="elapsed">
      {Math.floor(total / 3600)}:{pad(Math.floor(total / 60) % 60)}:
      {pad(total % 60)}
    </span>
  );
}
