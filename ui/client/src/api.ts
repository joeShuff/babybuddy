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
  /** The id of the entry that was added. */
  saved?: number;
}

let csrfToken = "";

export function setCsrfToken(token: string) {
  csrfToken = token;
}

/** Request JSON from a URL, or submit form data to it. */
export async function request(url: string, body?: FormData): Promise<Result> {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    body,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(body && { "X-CSRFToken": csrfToken }),
    },
  });
  if (response.status === 401) {
    // The server sends signed out users to the login page and back.
    window.location.reload();
  }
  const isJson = response.headers
    .get("Content-Type")
    ?.includes("application/json");
  const data = isJson ? await response.json() : {};
  return {
    status: response.status,
    data,
    messages: data.messages ?? [],
    redirect: data.redirect,
    errors: data.errors,
    saved: data.saved,
  };
}

/** Get the URL of the JSON version of a page. */
export function apiUrl(path: string) {
  return config.api + path.replace(/^\//, "");
}

/** Get the URL of a page in the classic UI. */
export function classicUrl(path: string) {
  return config.root + path.replace(/^\//, "");
}
