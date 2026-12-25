# Color

Color is where a tool looks trustworthy or cheap, so it is built and measured, never typed in by feel.

## 1. Find the main color

**They gave a logo.** Run `palette.mjs logo "<file>"`. Then look at the logo yourself: the color that covers most of the mark is the accent, even when a small detail is brighter. The script suggests one, and for an SVG it only estimates the areas. Other brand colors go to charts, illustrations or one brand moment, not to more buttons.

- *A gradient logo:* take the end that reads best on white and keep the gradient inside the logo.
- *A black and white logo:* offer a near-black main button with no accent at all, which looks deliberate, or choose an accent as in "No logo, no color".
- *A very pale or neon logo color:* keep it for the logo and for selected backgrounds. The script makes a readable version for text and buttons, and says what it changed.
- *A purple to blue gradient they never chose* is a template default, not a brand. Ask before you keep it.
- *The color that covers most of the logo may still fail* in one theme: a deep wine red can turn dusty pink on a dark ground. Build two or three candidates that are all in the logo, and look at them on the app's own screens in both themes before you choose.

**They named a color.** Use exactly that.

**No logo, no color.** Choose, and say so:

1. Search `ui-ux-pro-max --domain color` with the kind of product, for the usual answer.
2. Think about where the product lives and what its users look at all day. Take a hue from that world, not from fashion.
3. Avoid the look-alikes: violet to indigo, default Tailwind blue, and whatever the two closest competitors use. Avoid the usual escapes from them too, unless the product itself gives a reason: cream with terracotta, near-black with acid green, emerald on grey. What is left when everything is avoided is often teal or petrol, so that is no proof of thought either. Start from the product's world, not from the list. A color near red, amber or green is allowed when states also differ by shape and word.
4. Keep clear of status colors. An accent that is red, amber or green has to compete with errors, warnings and success. The script warns you when it is close. Then mark selected rows with a bar, a tick or bold text as well, because the two pale backgrounds look alike.
5. Build two or three candidates, look at the previews and pick **one**. Show one, not a menu, and name the runner-up in a few words.

## 2. Build the whole set

```
node "SKILL/scripts/palette.mjs" build --accent "#xxxxxx" --out .ui-redesign/color
```

Add `--light-only` when the app has no dark theme and the user did not ask for one. `--neutral cool`, `warm` or `pure` changes the greys. The default carries a trace of the accent. You get `tokens.css` for light and dark, `tokens.json` with every measured contrast, and `preview.html` to look at. Look at the preview before you go on: `look.mjs shots .ui-redesign/color/preview.html .ui-redesign/color --widths 1100 --full` makes a picture of it. Numbers can pass while the picture is dull or harsh.

If it looks wrong, change the accent or the greys and build again. Do not hand-edit single values: if you must, run `palette.mjs check "<text>" "<background>"` on every pair you touched.

## 3. Put it into the project

Use the project's own way of naming things. If it has tokens already, change their values, and keep the names and the way the values are written. Older shadcn projects write `0 0% 100%` and wrap it in `hsl(...)` elsewhere: a hex code there switches the color off. If there are no tokens, add `tokens.css`. Its dark set starts with `.dark` or `data-theme="dark"`. For an app that follows the system, put that set inside `@media (prefers-color-scheme: dark)` on `:root` instead.

| This set | shadcn/ui | Use it for |
| --- | --- | --- |
| `--bg-page` | `--background` | the page |
| `--bg-surface` | `--card` | cards, tables, panels |
| `--bg-raised` | `--popover` | menus, dialogs |
| `--bg-subtle` | `--muted`, `--sidebar` | sidebars, table heads |
| `--bg-hover` | `--accent` (theirs means hover) | hovered rows and items |
| `--text`, `--text-secondary`, `--text-muted` | `--foreground`, `--muted-foreground` | the three text levels; there is no fourth |
| `--accent`, `--on-accent` | `--primary`, `--primary-foreground` | the one main action |
| `--accent-subtle`, `--accent-text` | | selected items, links |
| `--success-mark`, `--warning-mark`, `--danger-mark`, `--info-mark` | | dots, rings, bars and thin lines of a status. The `-text` colors look dull there |
| `--border`, `--border-control` | `--border`, `--input` | hairlines; edges of inputs, which must be visible |
| `--focus` | `--ring` | keyboard focus |

For React Native, Flutter or Swift, put the values from `tokens.json` in the project's theme file.

Then replace every loose color in the code with a token. `inventory.mjs` counts what is left.

## 4. Use it well

The preview shows a ring, a dot and a thin line for each status in both themes. The marks are measured for strength, for 3:1 on every ground, and for staying apart for color-blind people.

- About nine tenths neutral. The accent marks the main action, the current selection and little else. If two things on a screen are filled with the accent, one is wrong.
- Color never carries meaning alone. Status gets a word or an icon too.
- **Status tags are calm:** the word in the text color, a hairline around it, and one small dot in the `-mark` color. A pale pill with text of the same color is the default of every component library, so a screen full of them looks generic, and users call it that. Give a dot only to a state that can change; a plain label is grey without one. This is the safe answer, not the only one: if the product offers a sign of its own (a small progress line in a pipeline tool, a signal in a network tool), use that beside the word.
- **Notes about a problem** are written in the text color on a quiet grey ground. Only the sign is red or amber (`--danger-mark`, `--warning-mark`). No red or yellow boxes, no colored sentences, no colored stripe on the edge. Only the message under a wrong field is red.
- The `-subtle` colors are for rare, large, meaningful areas, such as the one row that is selected or the one banner that stops the work.
- **Charts:** default to one accent series against `--chart-quiet`. Use `--chart-1` to `--chart-5` only when several series must be told apart. They were chosen to stay apart for red-green color blindness, but label the lines directly anyway.
- **Dark theme:** depth comes from lighter surfaces, not shadows. Check it as carefully as the light one. If the app never had one, offer it; do not add it unasked.
- Text on a picture or a gradient has no fixed contrast: check the worst spot.
