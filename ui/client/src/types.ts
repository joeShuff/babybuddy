export interface Child {
  id: number;
  slug: string;
  name: string;
  picture: string;
  born: string;
  age: string;
  /** Only in the session. */
  habits?: Habits;
}

export interface Medication {
  id: number;
  name: string;
  dosage: string;
  since: string;
  /** When the next dose can be given, while it is too soon. */
  next: string | null;
}

/** The usual entries of a child, to offer again. */
export interface Habits {
  /** The models with any entries, of those that not everyone needs. */
  used: string[];
  feeding: {
    breast: boolean;
    bottle: { id: number; type: string; amount: string } | null;
  };
  medications: Medication[];
}

export interface Timer {
  id: number;
  title: string;
  name: string;
  /** The name as it was entered, if it was. */
  label: string;
  start: string;
  /** What the timer is for, if its name says so. */
  kind: string | null;
  child: { id: number; name: string; slug: string } | null;
  user: string;
  started_at?: string;
  started: string;
  elapsed: number;
}

export interface Tag {
  name: string;
  color: string;
}

export interface TimelineEvent {
  type: string;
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
  date_text: string;
  previous: string;
  next: string | null;
  events: TimelineEvent[];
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
}

export interface FormPayload {
  /** Not set when the link to the page is no longer valid. */
  form: Form | null;
  /** The name of the entry, if it exists. */
  object: string | null;
  items?: number;
  locked?: boolean;
}

/** How the user arranged the home page, as ids of sections. */
export interface HomeLayout {
  order: string[];
  /** Shown or hidden by choice. The others are up to the app. */
  show: string[];
  hide: string[];
}

export interface Session {
  csrf: string;
  user: { name: string; is_staff: boolean };
  permissions: string[];
  children: Child[];
  timers: Timer[];
  layout: HomeLayout;
  refresh: number | null;
  version: string;
}

export interface Card {
  id: string;
  type: string;
  kind: string;
  title: string;
  path?: string;
  edit_path?: string;
  headline?: string | null;
  /** When it last happened. */
  at?: string;
  subtitle?: string;
  lines?: string[];
  badge?: string;
  days?: any[];
  methods?: { text: string; label: string }[];
  stats?: { title: string; text: string | null }[];
  notes?: { time: string; text: string; path: string }[];
  timers?: Timer[];
}
