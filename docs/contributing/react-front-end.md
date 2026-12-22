# React front end

Baby Buddy has two front ends: the classic one, made of Django templates, and a
React app served at `/ui/`. "Try the new UI" and "Back to the classic UI" in the
menus switch between them. The choice is kept in a cookie, so it is made per
device, and is used when opening the root of the site.

## Structure

All of it is in the `ui` Django app:

- `ui/client` is the React app, in TypeScript. `gulp client` builds it in to
  `babybuddy/static/babybuddy/ui`.
- `ui/urls.py` and `ui/views.py` serve the app and its data at `/ui/api/`.
- `ui/serializers.py` and `ui/cards.py` prepare that data.

The paths in both front ends are the same: `/feedings/` is `/ui/feedings/` in the
React app, which loads its data from `/ui/api/feedings/`. The data views extend
the views of the Django pages, so permissions, filters, forms, validation and
messages are shared. They are only for this front end and can change at any time.
Use the [API](../api.md) for anything else.

## Making changes

- A new **field** in a form shows up in both front ends.
- A new **column** in a list has to be added in `serialize_row` in
  `ui/serializers.py`, and in `ui/client/src/resources.tsx`.
- A new **page** needs a route in `ui/client/src/main.tsx`. The data for class
  based views comes from `json_view` in `ui/views.py`.
- A new **dashboard card** has to be added in `ui/cards.py`.
- Dates, numbers and durations are formatted by the server.
- Text goes through `t()`, which uses the same translations as the Django
  templates. `gulp makemessages` does not look for text in the React app, so text
  that is not used in Python or a template stays in English.
