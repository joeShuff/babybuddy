import type { ReactNode } from "react";
import { classicUrl } from "../api";
import { useSession } from "../session";

/** A form that is handled by the classic UI, which then opens the next page. */
export function ClassicForm({
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
  const { session } = useSession();
  return (
    <form method="post" action={classicUrl(path)}>
      <input type="hidden" name="csrfmiddlewaretoken" value={session.csrf} />
      {children}
    </form>
  );
}
