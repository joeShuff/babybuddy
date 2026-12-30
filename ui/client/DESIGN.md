# Design: Baby Buddy

The system that every page of the React front end shares, made with
[Hallmark](https://github.com/Nutlope/hallmark). Read this before building a page
and change it on purpose.

## System

- Shape: app screen. This is a tool for tired people with one free hand, often in
  the dark.
- First rule: what people do ten times a day takes one tap, and can be changed or
  undone after. A form is for what is different this time.
- Theme: Dose, light by day and dark when the device is. Genre: modern-minimal.
- Axes: light / grotesk-sans / chromatic green. Posture: restrained.

## Tokens

`src/tokens.css` is the source of truth. No color, font or spacing outside it, and
every color has a day and a night value.

- **Paper** is a warm white, or a green black at night, in three steps.
- **Muted** is for everything that supports a figure.
- **The accent** is one green. It is for the main action, the current tab, what is
  running now, and the selected day or choice.
- **Plastics** (`--plastic-*`) are the material of a key, by kind of entry. They
  are only for keys, and always next to an icon or a label that says the same.
- **Tags** have the color a person chose, only in a dot next to the name.
- **Series** in a graph use `--color-chart-1` to `6`, in that order. Check any
  change with a tool for color blindness, on the paper of both modes.
- **Display** is Schibsted Grotesk, for titles and figures. **Body** is Instrument
  Sans. **Label** is DM Mono, for clocks, times ago and doses on a key.

## Building blocks

- **The log** is what Baby Buddy is known by: a row per kind of entry, with what
  was last, how long ago, and moulded keys that save on one tap. The clear key
  with a plus opens the form.
- **The dock** has the running timers, on every page. Stop saves the entry.
- **The day bars** show the last days of a kind of entry, with today in green.
- **Records** are everything else: a title on a rule, without a box.
- **Home** is made of sections that a person can move and hide. Those of the same
  kind join up when they are next to each other. Everything is shown until they
  choose, except rows for what a family never logged.
- **Lists** are dense rows on hairlines, and a table when there is room.
- **Forms** are one narrow column. A choice is a row of keys, and a time has keys
  for now and a little earlier. Notes, tags and other extras are folded away,
  unless they have a value.
- **Toasts** say what was saved, with Edit and Undo. They go away when a form
  opens, so that they never cover its buttons.
- Never a card in a card, and never a wall of cards.
- Parts of a whole use the three `--color-part-*` steps, always with their
  numbers in text.

## Controls

- Primary: green, one per page. Everything to touch is at least 44px.
- Deleting is the only red button, and only on the page that asks for it.
- A field has a border in `--color-edge`, and a focus ring.

## Text

- Labels are in sentence case, never tracked capitals.
- Facts next to each other are separated by space (`.facts`), not by dots.
- An icon has no colored tile behind it.

## States and motion

- Every page has a loading (`PageState`), empty, error and full state.
- Motion only shows a change of state, and ends at once with reduced motion.

## Checking

With the development server running and a signed in page:

```
node <hallmark>/scripts/sloplint.mjs ui/client/src --genre modern-minimal --scope app --render --url <page>
```
