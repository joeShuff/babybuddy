import { useEffect } from "react";
import { useSession } from "../session";
import type { Child } from "../types";
import { useTitle } from "./ui";

/**
 * The title of a page about a child. The top bar shows who it is about, and new
 * entries are then for the same child.
 */
export function ChildHeader({
  child,
  title,
}: {
  child: Child;
  /** Only when it is not clear from the page itself. */
  title?: string;
}) {
  const { setChild } = useSession();
  useTitle(title ? `${title}: ${child.name}` : child.name);
  useEffect(() => setChild(child.slug), [setChild, child.slug]);
  return (
    <h1 className={title ? undefined : "visually-hidden"}>
      {title ?? child.name}
    </h1>
  );
}
