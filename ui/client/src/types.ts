export interface Child {
  id: number;
  slug: string;
  name: string;
  first_name: string;
  picture: string;
  born: string;
  age: string;
}

export interface Timer {
  id: number;
  name: string;
  title: string;
  child: { name: string; slug: string } | null;
  user: string;
  started: string;
  started_at?: string;
  elapsed: number;
}

export interface Tag {
  name: string;
  color: string;
  text_color: string;
}

export interface Session {
  csrf: string;
  language: string;
  user: { name: string; is_staff: boolean } | null;
  permissions?: string[];
  children?: Child[];
  timers?: Timer[];
  refresh?: number | null;
  version?: string;
}

export interface Choice {
  value: string;
  label: string;
  picture?: string;
}

export interface Field {
  name: string;
  type: string;
  label: string;
  help_text: string;
  required: boolean;
  disabled: boolean;
  value: any;
  attrs: Record<string, string>;
  choices?: Choice[];
  suggestions?: Tag[];
}

export type Errors = Record<string, string[]>;

export interface Form {
  fieldsets: { layout: string; label: string; fields: Field[] }[];
  errors: Errors;
}

export interface FormPayload {
  form: Form | null;
  object: string | null;
  locked?: boolean;
  items?: number;
}

export interface TimelineEvent {
  type: string;
  stage: "start" | "end" | null;
  event: string;
  details: string[];
  time: string;
  since: string;
  duration?: string;
  since_previous?: string;
  edit_path: string;
  tags: Tag[];
}

export interface Timeline {
  date: string;
  date_text: string;
  previous: string;
  next: string | null;
  events: TimelineEvent[];
}

export interface Card {
  id: string;
  type: string;
  kind: string;
  title: string;
  path?: string;
  edit_path?: string;
  headline?: string | null;
  subtitle?: string;
  lines?: string[];
  badge?: string;
  days?: any[];
  methods?: { text: string; label: string }[];
  stats?: { title: string; text: string | null }[];
  notes?: { time: string; text: string; path: string }[];
  timers?: Timer[];
}
