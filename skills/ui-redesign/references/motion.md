# Motion

Users judge a redesign by how it moves as much as by how it looks. Three things go wrong most: too few places move, the lengths are cut down until nothing is felt, and the page stutters while it loads.

## How much is right

**They gave recordings for the animations.** Then they asked for that feel. Start with the measured length and curve, in full, and use it in every matching place. Do not halve it because "this tool is used all day": that is the change users notice first and like least. What keeps a long animation from being slow is that nothing waits for it. The click counts at once, the new content is already there and can be used, a second click interrupts it, and leaving is shorter than coming in.

This beats the helpers. Emil's skills would delete motion on menus, tabs, page changes and lists because they are used often. That is right when nobody asked for motion, and wrong when the user handed you a recording of exactly that.

**They want animations but have no recording.** Then calm but complete: every row of the motion list gets an answer. Starting values, to be judged by eye: button press 100 to 150 ms; menu 150 to 200 in, about 120 out; side panel and dialog 250 to 300 in, about 200 out; the marker in menus and tabs 200 to 250; the content of a new page, one short fade of about 200, only `opacity` and a few pixels; a removed row closes in about 200; bars and figures grow once, at most 500. Exact curves: `emil/animate`. This also beats Emil's rule to delete motion on menus, tabs and page changes.

**They did not mention animations.** Follow `emil/animate` as it is.

**Always instant:** typing, filtering, live updates, moving through items with the keyboard. Sorting too, unless they asked for animations and the list is short (about 50 rows): then the rows glide to their new places in about 250 ms, so the eye can follow one. And everything, when the system asks for reduced motion.

## The motion list

Write it in `DESIGN.md`, one row for every kind of change the app has. "None" is a fine answer when there is a reason. A row with a way in and no way out is unfinished.

| Change | In | Out | Curve | From |
| --- | --- | --- | --- | --- |
| Going to another page | | | | |
| The marker in menus and tabs | | | | |
| A list or cards appear | | | | |
| Side panel opens, closes, shows the next item | | | | |
| Menu, picker, tooltip | | | | |
| Dialog | | | | |
| Fold or group opens | | | | |
| Button pressed | | | | |
| A figure, bar or chart appears | | | | |
| Something added, removed or done, and undone | | | | |
| Next and back between steps | | | | |
| Rows change order, or are dragged | | | | |
| Light to dark | | | | |

Two or three curves and three or four lengths, as tokens. "From" says which reference it comes from, or "own".

What makes the small ones feel right:

- *Press:* shrinks to about 0.98 and springs back.
- *Marker in tabs:* place and width change together.
- *A figure that changes* counts to its new value, with `tabular-nums` so nothing jumps.
- *A card that opens* grows from where it is, so people keep their place.
- *Steps:* forward comes in from the right, back from the left.
- *Drag:* the others make room while the item is still held.
- *Changed my mind:* a second click turns the movement around from where it is now. It never waits, never jumps.
- *Delete and undo:* the row leaves, and comes back to the same spot.
- *An icon with two states* (menu and close, play and pause) turns into the other in up to 300 ms.
- *A label that appears on hover* also appears on keyboard focus.

Remove what only decorates: buttons that lean to the mouse and light that follows it (landing pages at most, never touch screens), endless pulses, cards that jump on hover, things that fly in from all sides.

## Make it smooth

- **Move only `transform` and `opacity`,** in CSS or the Web Animations API. The browser can then run it apart from the page's own work, so it goes on while the next page loads. Anything that a script moves frame by frame, and anything that changes `width`, `height`, `left` or `top`, stops whenever the page is busy.
- **The usual stutter:** the animation starts at the same moment as heavy work, such as loading the next page or building a long table. Start it before the work, keep the work small (fewer rows first, the rest after), or let the old screen leave while the new one gets ready.
- **A marker or panel that changes size:** scale it or move two edges with `transform` instead of animating `width`.
- **A height that opens** is the usual exception. Keep it short and the content small.
- **Many rows:** let the first screenful come in one after the other, 30 to 60 ms apart, and show the rest at once.
- **Way out:** the element must stay on the page until it has left. Use what the project's component library offers for that, or `@starting-style` with `transition-behavior: allow-discrete`, or the View Transition API where it exists (test for `document.startViewTransition`, and give each named element a unique name).
- **No blurred glass or huge soft shadows** behind moving things. They cost a lot on weak computers.
- No new animation library without a yes in the plan. CSS does nearly all of this.

## Measure it

Put every move from the list under `moves` in `pages.json`, also closing and going back, and run:

```
node "SKILL/scripts/look.mjs" feel .ui-redesign/pages.json .ui-redesign/shots/moves
```

It prints what animates, for how long, how fast it starts, the longest pause and the share of missed frames, and saves a slow-motion strip of each move. Run it before you change anything and again afterwards, on the same computer.

- A move that uses data up (delete, reconnect) is blocked, or with `"writes": true` done four times. Fill the data again afterwards.
- `NOTHING MOVES` where the motion list says something should: it was forgotten.
- A start later than 100 ms or a pause over 100 ms: people feel that. When the animation waits for data, open the panel first and let the data come in. Find the work that blocks it.
- `width`, `left` or `all` in the list: rebuild it with `transform`.
- Put the strip beside the `move` strip of the reference. Same start, same direction, same rhythm?

Use a production build for the numbers. A development server compiles pages while you click, which users never see.

Then try to break it: click twice quickly, go back in the middle, press Escape while it opens, and run `feel` with `--reduced`. The numbers say that it is smooth. Only the user can say that it feels right.
