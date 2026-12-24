# Who decides what

**In this file:** how much to open, order of authority, owners, Astryx, known conflicts, when a helper is missing.

The helpers are installed in KIT and do not trigger by themselves. Open the files listed for the stage you are in, use them, and move on. Relative links inside a helper resolve from its own folder.

## How much to open

All of it together is far too much to read. For a **small app** (up to about six screens) these are enough: `impeccable/reference/operate.md`, `unslop/references/signs.md`, `krehel/better-layout/SKILL.md`, `krehel/better-typography/SKILL.md`, `emil/animate/SKILL.md`, and at the end `web-guidelines/references/command.md`. For a marketing page, swap the first for Hallmark. Open others only when the job comes up. In `critique-rubric.md`, read the ten heuristics and the severity list and skip the rest.

## Order of authority

When two sources disagree, the higher one wins:

1. What the user said
2. What the app must do, and platform rules (iOS, Android, web accessibility)
3. `DESIGN.md` for this project, once the user has agreed to it
4. The owner of the job in the table below
5. Any other helper

## Owners

| Job | Owner: open this | Second opinion, only if needed |
| --- | --- | --- |
| Judge an app screen or dashboard | `impeccable/reference/critique-rubric.md` for the scoring, `impeccable/reference/operate.md` for what a working tool needs | `krehel/better-interface/SKILL.md` |
| Spot what looks AI-made | `look.mjs check` for what can be measured, then `unslop/references/signs.md` | `impeccable/reference/craft-floor.md` |
| Give it its own character | `unslop/SKILL.md`, section "Direction" | |
| Measure a website or screenshot | `extract-taste/SKILL.md`, step 1 only (`measure.mjs`) | |
| Watch a long video or a YouTube link | `watch/SKILL.md`, always with `--engine local` unless the user agrees to upload | |
| Read animations in a screen recording | this skill's `scripts/motion.mjs` | |
| Colors | `references/color.md` and `scripts/palette.mjs` in this skill | `krehel/better-colors/SKILL.md` for token names and usage; `ui-ux-pro-max` for ideas by product type |
| Text: sizes, weights, spacing | `krehel/better-typography/SKILL.md` | `ui-ux-pro-max` font pairings for ideas |
| Layout, grouping, responsive | `krehel/better-layout/SKILL.md` | Astryx page skeletons, see below |
| Tables, filters, forms, settings, states | `impeccable/reference/operate.md`, `harden.md`, `onboard.md` | Astryx page skeletons |
| Corners, shadows, icons | `krehel/better-ui/SKILL.md` | |
| Wording in the interface | `krehel/better-writing/SKILL.md` | |
| All motion | [motion.md](motion.md) first, then `emil/` in the order below | |
| Charts | `ui-ux-pro-max` with `--domain chart` for the type; `references/color.md` for colors | |
| Picking a library | `emil/pick-ui-library/SKILL.md`, after checking what is installed | |
| Marketing site or landing page | `hallmark/references/redesign.md` with `hallmark/SKILL.md` | `frontend-design/SKILL.md` |
| Web app on a phone | `emil/mobile-native/SKILL.md` | |
| React Native or Expo | `react-native/SKILL.md`, `emil/animate-expo/SKILL.md` | `impeccable/reference/adapt.native.md` |
| iOS or Android native | `impeccable/reference/ios.md` or `android.md` | `emil/write-swift/SKILL.md` |
| Accessibility | `look.mjs check`, then `krehel/better-accessibility/SKILL.md` for what no script can see | |
| Final code checklist, web | `web-guidelines/references/command.md` | |
| Widths from phone to desktop | `krehel/viewport-audit/SKILL.md` for what to look for | |
| Worst-case content | `emil/break-ui/SKILL.md` | |

**Motion, in this order:** `emil/remove-animations` (delete what only decorates; what the user's references show stays), `emil/find-animation-opportunities` (what is missing), `emil/animate` (build one), `emil/choreograph` (several things together), `emil/gestures` (drag and swipe), `emil/animation-performance` (it stutters), `emil/review-animations` with its `STANDARDS.md` (final check).

**Searching ui-ux-pro-max** (needs Python; try `python`, then `python3`, then `py -3`):

```
python "KIT/ui-ux-pro-max/scripts/search.py" "crm sales" --domain color
python "KIT/ui-ux-pro-max/scripts/search.py" "dashboard" --domain typography
```

Domains: `product`, `style`, `color`, `typography`, `chart`, `ux`, `landing`, `icons`. Its answers come from lookup tables, so they are safe and ordinary. Use them as a starting point, never as the finished direction.

## Astryx (Meta's design system)

Astryx is a component library for **React 19**, not a set of style rules. There are two ways to use it:

- **As a layout teacher, for any project.** Its page skeletons show real spacing and structure for dashboards, tables, detail pages, settings and forms. Run these inside `KIT/tools`, so nothing is added to the user's project:
  ```
  npx astryx template --list --type page
  npx astryx build "crm pipeline with a contact table"
  npx astryx template dashboard --skeleton
  ```
  Read the structure and the gaps, then build it with the project's own components.
- **As the component library, only with a yes.** Offer it only when the project is React 19 or later and has no component library worth keeping. It replaces buttons, inputs, tables and dialogs across the app and is still in beta, so put it in the plan as a choice with that cost. If they agree, install it in the project and follow the guide that `npx astryx init` writes. Never run `init` in a project that has not adopted it. If the project already uses Astryx, it is the owner of components and tokens: theme it with the new palette.

Never mix two component libraries on one screen.

## Known conflicts, already settled

| They disagree on | Do this |
| --- | --- |
| Stopping to ask | Several helpers want their own interview or approval. There is one interview and one stop, both in SKILL.md. |
| Where design notes live | One `DESIGN.md` at the root. No `PRODUCT.md`, `design.md`, `.impeccable/`, `.hallmark/` or `taste/` folders. |
| Animating blur, shadow or clip-path | Impeccable is generous, Emil is strict. Emil wins: `transform` and `opacity`, plus his named exceptions. |
| Entrance animations in tools | None when a dashboard or tool loads, unless the user asked for animations. On a marketing page, one. |
| Capital letters | The Vercel checklist wants Title Case and "&". Use sentence case and "and", unless the app already has a house style. |
| Where curves come from | `emil/animate` wants only its own tables. A curve measured from a reference the user likes comes first, as long as it is an ease-out for things coming in. Otherwise use Emil's. |
| Font weights | Unslop stops at 600. Follow the project's typeface; two or three weights in total. |
| Coding fonts for "technical" dashboards | `ui-ux-pro-max` suggests them for headings. Use them only for code, IDs and maybe numbers. |
| Colorful backgrounds | Tools keep near-neutral surfaces. Color goes to the main action, selection, status and data. |
| Small label above every heading | Leave it out. |
| Hallmark on app screens | Hallmark is for marketing pages here. App screens follow `operate.md`. |
| Motion on menus, tabs, page changes and lists | Emil's skills delete it because it is seen often. If the user gave recordings or asked for animations, `motion.md` decides. |
| Stress tests | `emil/break-ui` wants a switch built into the app and stops after its report. Use its catalog of cases only, fake them from outside (`looking.md`, "States"), and go on. |
| Status tags | Several helpers accept or suggest pale pills with colored text. Use the calm tag in `color.md`. |
| Fully round buttons and tags | Unslop calls it a sign when everything is a pill. Fine when the references or the logo are round; then keep it to buttons, tags and tabs, and give cards and fields their own radius. |
| Numbers with tiny charts in every card | A figure, a label and what it compares to is enough. Add a small chart only when the trend changes a decision. |

## When a helper is missing

Do the job anyway from these short rules, and say in the final report which helper was missing.

- **Type:** one family; body 14 to 16px in tools and 16px or more in reading; line height 1.5 for text and 1.2 for headings; 5 or 6 sizes in total; `tabular-nums` for figures.
- **Layout:** multiples of 4; space between groups at least twice the space inside; one main action per view; controls 32 to 40px high on desktop, 44px on touch.
- **Motion:** `motion.md` needs no helper. Without references: 100 to 200 ms for feedback, 150 to 250 for menus, 200 to 300 for dialogs, up to 500 for large sheets; ease-out coming in, shorter going out.
- **Color:** `palette.mjs` needs no helper.
- **Review:** look for purple gradients, glow, gradient text, emoji as icons, cards inside cards, equal boxes in rows, five greys that nearly match, and text under 12px.
