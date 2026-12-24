import {
  Baby,
  Beaker,
  Droplets,
  Activity,
  CircleUserRound,
  Moon,
  Pill,
  Ruler,
  Scale,
  ScanFace,
  Smile,
  StickyNote,
  Tag,
  Thermometer,
  Timer,
  Utensils,
  type LucideIcon,
} from "lucide-react";

/**
 * How the value of a column is shown. The values are formatted by the server.
 */
type ColumnType = "child" | "contents" | "flag" | "image" | "color" | "tags";

export interface Column {
  name: string;
  label: string;
  type?: ColumnType;
  /** Whether the value needs its label to be understood. */
  labelled?: boolean;
  /** Only shown when there is room for a table. */
  minor?: boolean;
}

export interface Resource {
  /** The first part of the path of the pages. */
  path: string;
  /** The model name used in permissions, and as the color of the resource. */
  model: string;
  permission?: string;
  icon: LucideIcon;
  /** All labels are strings from the Django catalog. */
  title: string;
  singular: string;
  add: string;
  update?: string;
  empty: string;
  columns: Column[];
  /** The field that identifies an entry in its path. */
  key?: "id" | "slug";
  /** The path to edit an entry, when the entry has a page of its own. */
  editPath?: string;
}

const child: Column = { name: "child", label: "Child", type: "child" };
const tags: Column = { name: "tags", label: "Tags", type: "tags" };
const previous: Column = {
  name: "previous",
  label: "Previous",
  minor: true,
};
const duration: Column = { name: "duration", label: "Duration" };

export const icons: Record<string, LucideIcon> = {
  bmi: Activity,
  child: Baby,
  diaperchange: Droplets,
  feeding: Utensils,
  head_circumference: ScanFace,
  height: Ruler,
  medication: Pill,
  note: StickyNote,
  pumping: Beaker,
  sleep: Moon,
  statistics: Activity,
  tag: Tag,
  temperature: Thermometer,
  timer: Timer,
  tummytime: Smile,
  user: CircleUserRound,
  weight: Scale,
};

export const resources: Resource[] = [
  {
    path: "feedings",
    model: "feeding",
    icon: icons.feeding,
    title: "Feedings",
    singular: "Feeding",
    add: "Add a Feeding",
    update: "Update a Feeding",
    empty: "No feedings found.",
    columns: [
      { name: "start", label: "Date" },
      child,
      { name: "method", label: "Method" },
      { name: "type", label: "Type" },
      { name: "amount", label: "Amount", labelled: true },
      duration,
      previous,
      tags,
    ],
  },
  {
    path: "changes",
    model: "diaperchange",
    icon: icons.diaperchange,
    title: "Diaper Changes",
    singular: "Diaper Change",
    add: "Add a Diaper Change",
    update: "Update a Diaper Change",
    empty: "No diaper changes found.",
    columns: [
      { name: "time", label: "Time" },
      child,
      { name: "contents", label: "Contents", type: "contents" },
      { name: "color", label: "Color" },
      { name: "amount", label: "Amount", labelled: true },
      previous,
      tags,
    ],
  },
  {
    path: "sleep",
    model: "sleep",
    icon: icons.sleep,
    title: "Sleep",
    singular: "Sleep",
    add: "Add a Sleep Entry",
    update: "Update a Sleep Entry",
    empty: "No sleep entries found.",
    columns: [
      { name: "start", label: "Start" },
      { name: "end", label: "End", labelled: true },
      child,
      duration,
      previous,
      { name: "nap", label: "Nap", type: "flag" },
      tags,
    ],
  },
  {
    path: "tummy-time",
    model: "tummytime",
    icon: icons.tummytime,
    title: "Tummy Time",
    singular: "Tummy Time",
    add: "Add a Tummy Time Entry",
    update: "Update a Tummy Time Entry",
    empty: "No tummy time entries found.",
    columns: [
      { name: "start", label: "Start" },
      { name: "end", label: "End", labelled: true },
      child,
      duration,
      previous,
      { name: "milestone", label: "Milestone" },
      tags,
    ],
  },
  {
    path: "pumping",
    model: "pumping",
    icon: icons.pumping,
    title: "Pumping",
    singular: "Pumping",
    add: "Add a Pumping Entry",
    update: "Update a Pumping Entry",
    empty: "No pumping entries found.",
    columns: [
      { name: "start", label: "Date" },
      child,
      { name: "amount", label: "Amount", labelled: true },
      duration,
      previous,
      tags,
    ],
  },
  {
    path: "medication",
    model: "medication",
    icon: icons.medication,
    title: "Medication",
    singular: "Medication",
    add: "Add a Medication Entry",
    update: "Update a Medication Entry",
    empty: "No medication entries found.",
    columns: [
      { name: "time", label: "Date" },
      child,
      { name: "medication", label: "Medication Name" },
      { name: "dosage", label: "Dosage" },
      {
        name: "next_dose_interval",
        label: "Next Dose Interval",
        labelled: true,
      },
      tags,
    ],
  },
  {
    path: "notes",
    model: "note",
    icon: icons.note,
    title: "Notes",
    singular: "Note",
    add: "Add a Note",
    update: "Update a Note",
    empty: "No notes found.",
    columns: [
      { name: "time", label: "Time" },
      child,
      { name: "image", label: "Image", type: "image" },
      { name: "note", label: "Note" },
      tags,
    ],
  },
  {
    path: "weight",
    model: "weight",
    icon: icons.weight,
    title: "Weight",
    singular: "Weight",
    add: "Add a Weight Entry",
    update: "Update a Weight Entry",
    empty: "No weight entries found.",
    columns: [
      { name: "date", label: "Date" },
      child,
      { name: "weight", label: "Weight" },
      tags,
    ],
  },
  {
    path: "height",
    model: "height",
    icon: icons.height,
    title: "Height",
    singular: "Height",
    add: "Add a Height Entry",
    update: "Update a Height Entry",
    empty: "No height entries found.",
    columns: [
      { name: "date", label: "Date" },
      child,
      { name: "height", label: "Height" },
      tags,
    ],
  },
  {
    path: "head-circumference",
    model: "head_circumference",
    permission: "headcircumference",
    icon: icons.head_circumference,
    title: "Head Circumference",
    singular: "Head Circumference",
    add: "Add a Head Circumference Entry",
    update: "Update a Head Circumference Entry",
    empty: "No head circumference entries found.",
    columns: [
      { name: "date", label: "Date" },
      child,
      { name: "head_circumference", label: "Head Circumference" },
      tags,
    ],
  },
  {
    path: "bmi",
    model: "bmi",
    icon: icons.bmi,
    title: "BMI",
    singular: "BMI",
    add: "Add a BMI Entry",
    update: "Update a BMI Entry",
    empty: "No BMI entries found.",
    columns: [
      { name: "date", label: "Date" },
      child,
      { name: "bmi", label: "BMI" },
      tags,
    ],
  },
  {
    path: "temperature",
    model: "temperature",
    icon: icons.temperature,
    title: "Temperature",
    singular: "Temperature",
    add: "Add a Temperature Reading",
    update: "Update a Temperature Reading",
    empty: "No temperature entries found.",
    columns: [
      { name: "time", label: "Date" },
      child,
      { name: "temperature", label: "Temperature" },
      tags,
    ],
  },
  {
    path: "children",
    model: "child",
    icon: icons.child,
    title: "Children",
    singular: "Child",
    add: "Add a Child",
    empty: "No children found.",
    key: "slug",
    editPath: "edit/",
    columns: [
      { name: "first_name", label: "First Name" },
      { name: "last_name", label: "Last Name" },
      { name: "born", label: "Birth Date", labelled: true },
    ],
  },
  {
    path: "timers",
    model: "timer",
    icon: icons.timer,
    title: "Timers",
    singular: "Timer",
    add: "Start Timer",
    empty: "No timer entries found.",
    editPath: "edit/",
    columns: [
      { name: "start", label: "Start" },
      { name: "name", label: "Name" },
      child,
      { name: "user", label: "User", labelled: true },
    ],
  },
  {
    path: "tags",
    model: "tag",
    icon: icons.tag,
    title: "Tags",
    singular: "Tag",
    add: "Add a Tag",
    update: "Update a Tag",
    empty: "No tags found.",
    key: "slug",
    editPath: "edit",
    columns: [
      { name: "name", label: "Name" },
      { name: "color", label: "Color", type: "color" },
      { name: "items", label: "Items Tagged", labelled: true },
      { name: "last_used", label: "Last Used", labelled: true },
    ],
  },
  {
    path: "users",
    model: "user",
    icon: icons.user,
    title: "Users",
    singular: "User",
    add: "Create User",
    empty: "No users found.",
    editPath: "edit/",
    columns: [
      { name: "username", label: "User" },
      { name: "first_name", label: "First Name" },
      { name: "last_name", label: "Last Name" },
      { name: "email", label: "Email" },
      { name: "is_read_only", label: "Read only", type: "flag" },
      { name: "is_caregiver", label: "Caregiver", type: "flag" },
      { name: "is_staff", label: "Staff", type: "flag" },
      { name: "is_active", label: "Active", type: "flag" },
      { name: "is_locked", label: "Locked", type: "flag" },
    ],
  },
];

export const byPath = Object.fromEntries(
  resources.map((resource) => [resource.path, resource]),
);

/** Whether it is about something that happened to a child. */
export const isEntry = (resource: Resource) =>
  !["children", "timers", "tags", "users"].includes(resource.path);

/** Get the name of a permission for a resource, e.g. "core.add_feeding". */
export function permission(
  resource: Resource,
  action: "view" | "add" | "change" | "delete",
) {
  const app = resource.model === "user" ? "admin" : "core";
  return `${app}.${action}_${resource.permission ?? resource.model}`;
}

/** The entries in the add menu, in the order of the Django menu. */
export const quickAdd = [
  "changes",
  "feedings",
  "medication",
  "pumping",
  "notes",
  "sleep",
  "tummy-time",
].map((path) => byPath[path]);

export const navigation = [
  {
    title: "Activities",
    items: [
      "changes",
      "feedings",
      "medication",
      "pumping",
      "sleep",
      "tummy-time",
    ],
  },
  {
    title: "Measurements",
    items: ["bmi", "head-circumference", "height", "temperature", "weight"],
  },
  { title: "Children", items: ["children", "notes"] },
].map(({ title, items }) => ({
  title,
  items: items.map((path) => byPath[path]),
}));
