import { config } from "./config";

export interface Message {
  level: string;
  text: string;
}

export interface Result {
  status: number;
  data: any;
  messages: Message[];
  redirect?: string;
}

/** Request JSON from a URL. */
export async function request(url: string): Promise<Result> {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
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
  };
}

/** Get the URL of a page in the classic UI. */
export function classicUrl(path: string) {
  return config.root + path.replace(/^\//, "");
}
