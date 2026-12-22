import { config } from "./config";
import type { Errors } from "./types";

export interface Message {
  level: string;
  text: string;
}

export interface Result {
  status: number;
  data: any;
  messages: Message[];
  redirect?: string;
  errors?: Errors;
}

let csrfToken = "";

export function setCsrfToken(token: string) {
  csrfToken = token;
}

/**
 * Request the JSON version of a page.
 * @param path the path of the page, e.g. "/feedings/?page=2".
 * @param body form data to submit to the page.
 */
export async function request(
  path: string,
  body?: FormData,
  retry = true,
): Promise<Result> {
  const response = await fetch(config.api + path.replace(/^\//, ""), {
    method: body ? "POST" : "GET",
    body,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(body ? { "X-CSRFToken": csrfToken } : {}),
    },
  });
  const isJson = response.headers
    .get("Content-Type")
    ?.includes("application/json");

  // Django answers with a page when the CSRF token is no longer valid, e.g.
  // after signing in again in another tab.
  if (body && retry && response.status === 403 && !isJson) {
    const session = await request("/session/");
    setCsrfToken(session.data.csrf);
    return request(path, body, false);
  }

  const data = isJson ? await response.json() : {};
  return {
    status: response.status,
    data,
    messages: data.messages ?? [],
    redirect: data.redirect,
    errors: data.errors,
  };
}
