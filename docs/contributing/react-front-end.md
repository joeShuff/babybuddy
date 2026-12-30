# React front end

Baby Buddy has a new front end, made with React and served at `/ui/`, next to the
classic one, made of Django templates. "Try the new UI" and "Back to the classic
UI" in the menus switch between them. The choice is kept in a cookie, so it is
made per device.

The paths in both front ends are the same: `/dashboard/` is `/ui/dashboard/` in
the React app. With the new UI chosen, each page opens in the React app if it has
that page, and in the classic UI if not.

## Structure

All of it is in the `ui` Django app:

- `ui/client` is the React app, in TypeScript. `gulp client` builds it in to
  `babybuddy/static/babybuddy/ui`.
- `ui/urls.py` lists the pages that are replaced, in `page_patterns`.
- `ui/views.py` serves the app, and the data for each page at `/ui/api/`. The
  data views extend the views of the Django pages, so permissions, filters, forms,
  validation and messages are shared.
  They are only for this front end and can change at any time. Use the
  [API](../api.md) for anything else.
- `ui/serializers.py` and `ui/cards.py` prepare that data.

Dates, numbers and durations are formatted by the server. Text goes through
`t()`, which uses the same translations as the Django templates.
`gulp makemessages` does not look for text in the React app, so text that is not
used in Python or a template stays in English.

## Design

The design follows the [Hallmark](https://github.com/Nutlope/hallmark) design
skill, with its Dose theme: light by day, dark when the device is. `ui/client/DESIGN.md` describes
the system that all pages share, and `ui/client/src/tokens.css` has its colors,
fonts and sizes.

## Adding a page

1. Add the page to `page_patterns` in `ui/urls.py`. Lists and forms get their data
   from the Django view. For any other page, add it to `PAYLOADS` in `ui/views.py`.
2. Add a route with the same path in `ui/client/src/main.tsx`.

Always do both. Links to the page, in either front end, then open the new one.

## Lists and forms

- The pages of a kind of entry come from `entry_pages` in `ui/urls.py` and its
  columns in `ui/client/src/resources.tsx`.
- A new **field** in a form shows up in both front ends.
- A new **column** in a list has to be added in `resources.tsx`. Its value comes
  from `serialize_row` in `ui/serializers.py`.

## Home page sections

`SECTIONS` in `ui/client/src/components/Sections.tsx` lists what can be on the home
page, in the default order. "Customize home" at the bottom of that page moves and
hides them. The result is saved per user in `HomeLayout` in `ui/models.py`, as the
ids of sections. Don't change these ids, or people lose their choices. A new section
shows up after the one it follows in `SECTIONS`.

## Quick entries

One tap in the log saves an entry, without its form. This is a normal `POST` to
the page that adds the entry, at `/ui/api/`, with `?quick=1`. The form still does
all of the validation. `ui/quick.py` fills in what was not sent:

- the values that the form starts with, such as the time and the only child.
- with `?timer=<id>`, the start and end of a timer, and what its name says it is
  for (`TIMER_KINDS`). There is no column for this, so a timer that was given
  another name in the classic UI is just a timer.
- with `?like=<id>`, the values of an earlier entry, such as the dose of a
  medication. Times, notes and pictures are never repeated.

When something is still missing or wrong, the answer is a 422 and the app opens the
form with the errors. A timer keeps running until its entry is saved.

What the log offers for a child comes from `get_habits` in `ui/quick.py`.
