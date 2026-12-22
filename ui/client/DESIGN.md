# Design: Baby Buddy

The system that every page of the React front end shares, made with
[Hallmark](https://github.com/Nutlope/hallmark). Read this before building a page
and change it on purpose.

## System

- Shape: app screen. This is a tool for tired people with one free hand, often in
  the dark.
- Theme: Ribbon, in the "two in the morning" colors. Genre: atmospheric.
- Axes: dark / grotesk-sans / warm. Posture: restrained.

## Tokens

`src/tokens.css` is the source of truth. No color, font or spacing outside it.

- **Paper** is blue-black, in three steps. Lighter is nearer.
- **Ink** is warm white, **muted** is for everything that supports a figure.
- **The accent** is one amber light. It is for the main action, the current tab,
  what is running now, and the selected day or choice. Kinds of entries do not have colors,
  they have icons.
- **Tags** have the color a person chose, only in a dot next to the name.
- **Series** in a graph use `--color-chart-1` to `6`, in that order. Check any
  change with a tool for color blindness, on the background of a panel.
- **Display** is Instrument Sans at 400, for page titles and figures, and at 500
  for small titles. **Body** is Figtree at 400 and 500.

## Building blocks

- **The ledger** is what Baby Buddy is known by: rows on hairlines, with how long
  ago first, then what it was, then edit and add.
- **The faders** show the last days as levels in a dark bed, on one raised panel.
- **Records** are everything else: a title on a rule, without a box.
- **Lists** are rows on hairlines too. With less room, the first cell of a row is its
  title and the others are labelled facts below it. Empty ones are left out.
- **Forms** are one narrow column. A choice is a row of pills, so that it takes
  one tap.
- **The clock** of a timer is the largest figure there is, on the one panel.
- A raised surface is for things to press, and for one panel per page. Never a
  card in a card, and never a wall of cards.
- Parts of a whole use the three `--color-part-*` steps, always with their
  numbers in text.

## Controls

- Primary: amber, pill, one per page. Secondary: a machined pill of the same
  height. Icon buttons have no surface. All are at least 44px to touch.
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
node <hallmark>/scripts/sloplint.mjs ui/client/src --genre atmospheric --scope app --render --url <page>
```
