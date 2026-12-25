# Direction, DESIGN.md and the roadmap

**In this file:** what the screen is for, the direction, DESIGN.md, BRIEF.md, COVERAGE.md, ROADMAP.md, what matters by kind of app.

## What the screen is for

Before any color, answer five questions for every main screen, in `BRIEF.md`:

1. What does the user have to decide here?
2. What do they do next, and how many clicks away is it?
3. What is shown twice, or is the same in nearly every row?
4. What can be folded away or merged?
5. What do they need for the decision that is not on this screen, though the app knows it?

The answers are the redesign. The look comes after. What they change goes into the plan, so the user can say no.

## The direction

Write five lines, from the product and not from fashion:

- **Product:** what it does and for whom
- **Character:** two or three concrete words. Not clean, modern, sleek, minimal or premium, which fit everything
- **What leads:** the one thing each main screen is about
- **Signature:** one small detail that only this product would have
- **Restraint:** what stays plain so that the rest can stand out. Plain does not mean unfinished: a settings page or a long form still needs groups, clear questions and help

## DESIGN.md

Short enough to be read before every screen, with exact values and the reason for each choice:

1. Direction: the five lines
2. Color: token names, what each is for, where the accent may appear
3. Type: family and where it is loaded from, 5 or 6 sizes with line height and weight, figures
4. Space and layout: the scale, page frame, column widths, density
5. Shape and depth: corner sizes, borders, when a shadow is allowed
6. Components: button kinds, inputs, table rows, tags, menus, dialogs, empty, loading and error states
7. Motion: the motion list from `motion.md`, two or three curves, three or four lengths, what never animates
8. Words: tone, button style, how dates and numbers are written
9. Do not: the mistakes this app used to make

**The typeface.** Keep the project's own if it has one that is really loaded. If not, a system font is a respectable choice and costs nothing: `system-ui`, or a stack that names one per system. To load one, take a free family (SIL Open Font License), for example from Google Fonts or Fontsource, and put the files into the project so the app asks no other server. Two weights are enough to start. Check that it has every letter the users' languages need. A paid font only when the user owns the license.

If the project has a `CLAUDE.md`, offer to add one line to it: "Before UI work, read DESIGN.md."

## BRIEF.md

Where things are (see `safe-copy.md`), what the app is, who uses it and on which screen size, the screens in order of importance, what each screen is for, the ten worst problems, the user's answers, the reference notes, and what must not change.

## COVERAGE.md

This list exists because of the most common complaint after a redesign: "here it looks like you did not work." It has one row for every screen **and** every part that opens or sits in a corner: menus, pickers, popovers, dialogs, side panels, the top right corner, the account menu, alerts, filters, sign-in, the phone menu, toasts. The other things that carry the brand get rows too: extension, emails, PDFs, error pages, tab icon. `inventory.mjs` prints the parts that open; the corners you find by looking.

| Part | Where | Better now | States | Motion | Seen |
| --- | --- | --- | --- | --- | --- |
| Folder picker | Contacts | Finds a folder by typing; before, a scroll through 40 | done | in and out | `contacts-picker-1440-light.png` |

- **Better now:** one sentence that says what the user can do faster or understand sooner. *Kept*, with the reason, when it was good already. No sentence, or one that only names the look, means unfinished.
- **States:** hover, focus, open, empty, loading, wrong, very long, as far as they apply.
- **Motion:** a row of the motion list, or "none" with the reason.
- **Seen:** the picture you looked at. `look.mjs seen .ui-redesign/COVERAGE.md .ui-redesign/after` lists the rows without one, and the pictures without a row.

For each row ask two things. Would the user notice that somebody worked here? Would a new user know what it is? An icon or a word that nobody can explain, such as a small flask that means "test mode", is replaced by plain words.

## ROADMAP.md

Ordered steps with a checkbox each. Every step names the screens or files, what changes, which helper to open, and how you will know that it is done. Keep each step small enough to look at in one go. This order works because each layer rests on the one before:

| # | Step | Done when |
| --- | --- | --- |
| 1 | **Foundation:** tokens for color, type, space, corners, shadow, motion | the app still runs, and old values point at the tokens |
| 1b | **Brand files:** copy the logo from `ui-references/` into the app's own assets, use it in the frame and as the browser or app icon, and load the chosen typeface for real | nothing in the app points at `ui-references/`, and the font file really loads |
| 2 | **Frame:** navigation, page header, page width, scrolling | every screen sits in the same frame and nothing is unreachable |
| 3 | **Core parts:** buttons, inputs, tables, cards, tags, menus, dialogs, with all states | one version of each, used everywhere |
| 4 | **Lead screen:** the most used one, finished completely | it looks right next to the references, with real content |
| 5 | **System fix:** what the lead screen taught you goes back into steps 1 to 3 and `DESIGN.md` | no special cases left in the lead screen |
| 6 | **Other screens,** in order of use | each one pictured and compared |
| 7 | **States:** empty, loading, error, very long, very many, none | each state seen once |
| 8 | **Words:** labels, errors, empty screens | buttons say what they do, errors say how to fix it |
| 9 | **Phone and in-between widths** | nothing clipped from 320px up |
| 9b | **Everything else with the brand:** extension, emails, PDFs, error pages, tab icon | each one seen as its user gets it |
| 10 | **Motion** | `motion.md`: every row of the motion list has its way in and out, and is measured |
| 11 | **Coverage** | every row of `COVERAGE.md` says what got better |
| 12 | **Final checks** | `build-loop.md`, "Final checks" |

Drop steps that do not apply and say so. For a small app (up to about five screens), join steps but keep the order, and write brief, roadmap and coverage into one file, `ROADMAP.md`, and give `look.mjs seen` that file.

## What matters by kind of app

**Dashboard, CRM, outreach tool, admin panel.** People live in it, so speed of reading beats beauty. The first screen answers "what needs me now?" and leads to the action, not four equal number boxes. Tables, in this order:

- *Merge* what belongs together: name with a picture and the email under it is one column, not three.
- *Drop* a column that says the same in nearly every row ("Active"). Mark only the rows that differ.
- *Say what to do, not only what is wrong:* "Reply to message" as a button in the row beats a tag "New message".
- *Keep the frequent action in the row,* the rare ones in a menu at its end, delete last and apart.
- *Search and a filter for "needs you"* above, with counts.
- *On a phone* each row becomes a card with less in it.
- Figures aligned right, 36 to 44px rows, a header that stays, sorting that shows its state, bulk actions on selection, a clear empty result.

 If the app lacks sorting, filters or bulk actions, suggest them in the plan; do not slip them in. Pipelines: columns with counts and totals, cards with only what decides the next step, dragging with a keyboard or menu way to do the same. Details open in a side panel beside the list when people go through many in a row, with previous, next and the place in the list, and the main actions always in reach. Keep the place of things that daily users know by heart. How much moves: `motion.md`.

**Marketing site or landing page.** One idea on the first screen, one main action, the real product shown early. More room, larger type, one memorable moment. Scroll effects must work without a mouse and with reduced motion. Watch loading weight.

**Mobile app.** Thumb reach decides where the main action goes. Tab bar for 3 to 5 places, native patterns for back, sheets and menus, 44pt (iOS) or 48dp (Android) touch targets, safe areas, text that follows the phone's size setting, and instant feedback on touch. Gestures always have a button that does the same. iOS and Android need not look identical.

**Things of the same kind with different amounts inside** (accounts, plans, integrations). Rows under each other with shared columns, never a two-column grid: cards of different heights leave holes and look out of order. If one needs help, its message and its button stand in its own row.

**Forms and settings.** One column, labels above fields, errors beside the field, saving that is obvious, dangerous actions apart from the rest.

**A long form that decides much** (a target profile, a pricing rule, a campaign). A plain stack of equal fields is what users call "not friendly". Put its name and main action in a clear head. Give every question its own card: the question in plain words, one line of help, the answer. Set opposites side by side (who fits, who does not). Show a scale as a bar with handles and with fields. Closed sections say what is set inside. The save bar appears only when something is unsaved.
