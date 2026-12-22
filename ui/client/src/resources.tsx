import {
  Baby,
  Beaker,
  Droplets,
  Activity,
  Moon,
  Pill,
  Ruler,
  Scale,
  ScanFace,
  Smile,
  StickyNote,
  Thermometer,
  Timer,
  Utensils,
  type LucideIcon,
} from "lucide-react";

interface Resource {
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
}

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
  temperature: Thermometer,
  timer: Timer,
  tummytime: Smile,
  weight: Scale,
};

const resources: Resource[] = [
  {
    path: "feedings",
    model: "feeding",
    icon: icons.feeding,
    title: "Feedings",
    singular: "Feeding",
    add: "Add a Feeding",
  },
  {
    path: "changes",
    model: "diaperchange",
    icon: icons.diaperchange,
    title: "Diaper Changes",
    singular: "Diaper Change",
    add: "Add a Diaper Change",
  },
  {
    path: "sleep",
    model: "sleep",
    icon: icons.sleep,
    title: "Sleep",
    singular: "Sleep",
    add: "Add a Sleep Entry",
  },
  {
    path: "tummy-time",
    model: "tummytime",
    icon: icons.tummytime,
    title: "Tummy Time",
    singular: "Tummy Time",
    add: "Add a Tummy Time Entry",
  },
  {
    path: "pumping",
    model: "pumping",
    icon: icons.pumping,
    title: "Pumping",
    singular: "Pumping",
    add: "Add a Pumping Entry",
  },
  {
    path: "medication",
    model: "medication",
    icon: icons.medication,
    title: "Medication",
    singular: "Medication",
    add: "Add a Medication Entry",
  },
  {
    path: "notes",
    model: "note",
    icon: icons.note,
    title: "Notes",
    singular: "Note",
    add: "Add a Note",
  },
  {
    path: "weight",
    model: "weight",
    icon: icons.weight,
    title: "Weight",
    singular: "Weight",
    add: "Add a Weight Entry",
  },
  {
    path: "height",
    model: "height",
    icon: icons.height,
    title: "Height",
    singular: "Height",
    add: "Add a Height Entry",
  },
  {
    path: "head-circumference",
    model: "head_circumference",
    permission: "headcircumference",
    icon: icons.head_circumference,
    title: "Head Circumference",
    singular: "Head Circumference",
    add: "Add a Head Circumference Entry",
  },
  {
    path: "bmi",
    model: "bmi",
    icon: icons.bmi,
    title: "BMI",
    singular: "BMI",
    add: "Add a BMI Entry",
  },
  {
    path: "temperature",
    model: "temperature",
    icon: icons.temperature,
    title: "Temperature",
    singular: "Temperature",
    add: "Add a Temperature Reading",
  },
  {
    path: "children",
    model: "child",
    icon: icons.child,
    title: "Children",
    singular: "Child",
    add: "Add a Child",
  },
  {
    path: "timers",
    model: "timer",
    icon: icons.timer,
    title: "Timers",
    singular: "Timer",
    add: "Start Timer",
  },
];

export const byPath = Object.fromEntries(
  resources.map((resource) => [resource.path, resource]),
);

/** Get the name of a permission for a resource, e.g. "core.add_feeding". */
export function permission(
  resource: Resource,
  action: "view" | "add" | "change" | "delete",
) {
  return `core.${action}_${resource.permission ?? resource.model}`;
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
