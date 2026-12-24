export interface Child {
  id: number;
  slug: string;
  name: string;
  picture: string;
  born: string;
  age: string;
}

export interface Timer {
  id: number;
  title: string;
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

export interface Session {
  csrf: string;
  user: { name: string; is_staff: boolean };
  permissions: string[];
  children: Child[];
  timers: Timer[];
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
  subtitle?: string;
  lines?: string[];
  badge?: string;
  days?: any[];
  methods?: { text: string; label: string }[];
  stats?: { title: string; text: string | null }[];
  notes?: { time: string; text: string; path: string }[];
  timers?: Timer[];
}
