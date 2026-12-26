# UI Redesign

[![tests](https://github.com/muhammadali-og/ui-redesign/actions/workflows/test.yml/badge.svg)](https://github.com/muhammadali-og/ui-redesign/actions/workflows/test.yml)

**One AI skill that redesigns the app you already have: the look, the usability and the animations, without breaking what it does.** It brings fourteen design helpers along (eleven skills and three tools), so there is nothing else to collect. For Claude Code, OpenAI Codex and Google Antigravity.

<a href="https://muhammadali-og.github.io/ui-redesign/docs/launch.mp4">
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/launch-still.webp">
  <img src="docs/launch.webp" alt="Launch film: every app has the same purple dashboard. Skill after skill has to be installed, until the screen is full: Ugh. Then one skill with all 11 inside turns the dashboard into a live city map, and every job still works." width="100%">
</picture>
</a>

**[▶ Watch with sound](https://muhammadali-og.github.io/ui-redesign/docs/launch.mp4)** (32 seconds)

```
npx skills add muhammadali-og/ui-redesign -g -a claude-code
```

Then open your project and type `/ui-redesign`. [Codex and Antigravity](#install) · [Your first chat](#your-first-chat) · [Try the demo app](https://muhammadali-og.github.io/ui-redesign/examples/rondel/after/)

## More than new colors

The skill asks what each screen is for, and rearranges it so that the next step is obvious.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/today.webp">
  <img src="docs/film.webp" alt="Film: a plain purple dashboard turns into a live city map. A van brings bikes to an empty station, the broken part of a bike is marked on a drawing, the app turns dark, and three phones show the mobile version." width="100%">
</picture>

![The start page before: four number boxes and a list of warnings. After: a city map with every station, the next van trip worked out, and today's rides compared with a usual day](docs/today.webp)

![The bike list before: a flat table with a red delete button in every row. After: bikes with a problem first, and a drawing that marks the broken part](docs/bikes.webp)

![The stations before: twelve equal cards. After: one box for every dock, filled when a bike is in it](docs/stations.webp)

![The dark theme on a desktop, and the start page on a phone](docs/dark.webp)

*Rondel is a made-up bike-sharing app, built for this page with the rules and tools of this skill. Both versions run on the same data and do the same work: the skill's own check did six jobs in each, such as sending the van, starting a repair and exporting the list, and the results matched. Click through them yourself: [before](https://muhammadali-og.github.io/ui-redesign/examples/rondel/before/) and [after](https://muhammadali-og.github.io/ui-redesign/examples/rondel/after/). The code is in [`examples/rondel`](examples/rondel).*

## Install

You need [Node.js](https://nodejs.org) 18 or newer, and Chrome or Edge for web apps. Type the line for your program into a terminal. The rest is fetched on the first run.

| Program | Install | Start it in the chat with |
| --- | --- | --- |
| **Claude Code** | `npx skills add muhammadali-og/ui-redesign -g -a claude-code` | `/ui-redesign` |
| **OpenAI Codex** | `npx skills add muhammadali-og/ui-redesign -g -a codex` | `$ui-redesign` |
| **Google Antigravity** | `npx skills add muhammadali-og/ui-redesign -g -a antigravity` | `/ui-redesign` |

Start a new chat afterwards. If the command does not show up, restart the program. Newer version: `npx skills update ui-redesign -g`.

**No terminal?** Paste this into the chat of your program:

> Download https://github.com/muhammadali-og/ui-redesign and copy its folder `skills/ui-redesign` into my personal skills folder.

The folders in your home folder are `.claude/skills` (Claude Code), `.agents/skills` (Codex) and `.gemini/config/skills` (Antigravity).

**Claude Code as a plugin.** Type these two lines in Claude Code, then start with `/ui-redesign:ui-redesign`:

```
/plugin marketplace add muhammadali-og/ui-redesign
/plugin install ui-redesign@ui-redesign
```

**In Codex and Antigravity,** the program may ask before it goes online or writes outside your project. The skill needs both on the first run, to fetch its helpers into one folder in your home folder. The skill was made and tried in Claude Code. In the other two, the installation is tested, but no whole redesign yet. Tell us how yours went.

## Your first chat

![The eight steps: reads your app, asks you once, studies the videos, builds the colors, shows a sample, builds on a copy, checks everything, you decide](docs/steps.webp)

**1. Open your project's folder** in your program and start a new chat.

**2. Type the command.** Alone is enough. You can also say what bothers you:

> /ui-redesign This is the tool my team uses all day. It looks dated, and nobody finds the open orders.

**3. Answer five questions.** Before it asks, it has looked at your app and tells you what it found. "You choose" is fine for each one.

| It asks for | A good answer |
| --- | --- |
| Your logo | The file, as SVG or PNG, in the folder `ui-references` that it made in your project |
| Color | "From the logo", a color you name, or "you choose" |
| Examples you like | A link, a screenshot or a video, and *what* you like about it: "the menu of this one, the table of that one" |
| How close | "As inspiration", or "copy this one closely" |
| How far | "Keep the layout", or "you may rearrange everything, but leave the checkout alone" |

**4. Click through the sample.** You get your busiest screens to try. Say what you do not like, in plain words: "too much red", "the list should come first". Say "go" when it is right.

**5. Let it build.** It works on a copy, screen by screen, and shows you pictures on the way.

**6. Try the finished copy,** then say "switch it". Only now your real app changes, and there is a way back.

Type the command once per chat. After that, just talk. On another day, type it again and it goes on where it stopped.

**More ways to start**

> /ui-redesign only the animations
>
> /ui-redesign only the settings page, keep everything else
>
> /ui-redesign Make it feel like the app in ui-references/menu.mp4
>
> /ui-redesign Do not ask me anything, choose yourself

### Videos are the best reference

- **A screen recording** of an app whose animations you like. Record at 60 frames a second and do each action twice. The skill goes through it frame by frame and measures what moves, how far and how long.
- **A reel or clip with design tips.** It reads the tips and uses the ones that fit your app.

What it needs to watch videos comes with the skill.

## Many design skills in one

Good design skills exist, but there are many. Finding them, installing each one and knowing which to trust when they disagree is work. `/ui-redesign` fetches fourteen helpers by itself, says which one decides what, and adds what they lack: a safe copy, measured checks, and proof that everything still works.

| Skill | Made by | What it decides here |
| --- | --- | --- |
| [Impeccable](https://github.com/pbakaus/impeccable) | Paul Bakaus | Judging screens, rules for working tools |
| [better-layout, better-typography and others](https://github.com/jakubkrehel/skills) | Jakub Krehel | Layout, type, surfaces, wording |
| [animate, choreograph and others](https://github.com/emilkowalski/skills) | Emil Kowalski | Animations and gestures |
| [Unslop](https://github.com/heydamir/unslop) | Damir Sokolovsky | What looks AI-made, and how to avoid it |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Next Level Builder | Fonts, palettes and chart types by product |
| [Hallmark](https://github.com/Nutlope/hallmark) | Hallmark contributors, Together AI | Websites and landing pages |
| [frontend-design](https://github.com/anthropics/skills) | Anthropic | Second opinion for websites |
| [Astryx](https://github.com/meta/astryx) | Meta | Page layouts to learn from |
| [web-design-guidelines, react-native-skills](https://github.com/vercel-labs/agent-skills) | Vercel | Final code checklist, phone apps |
| [extract-taste](https://github.com/ibelick/skills) | Julien Thibeaut | Measuring a website you like |
| [watch](https://github.com/bradautomates/claude-video) | Bradley Bonanno | Watching long videos and talks |
| [Playwright CLI](https://github.com/microsoft/playwright-cli), [axe-core](https://github.com/dequelabs/axe-core) | Microsoft, Deque | Driving the browser, accessibility |

They are downloaded from their makers, at fixed versions that were tested together. None of their files are in this project. Licenses are in [credits.md](skills/ui-redesign/references/credits.md).

## Why you can trust it with a working app

- **It works on a copy.** Your live app changes only when you say so.
- **It proves that nothing broke.** It does your app's main tasks before the first change and again at the end, and compares what the app sent, downloaded and stored.
- **It finds old bugs.** It goes through the pages and presses the tabs, sorts, filters and exports it can safely reach, before and after, and lists what was broken already apart from what is new.
- **It is about use, not paint.** For every screen it writes down what you can now do faster or understand sooner. A screen that only got new colors counts as unfinished.
- **It measures.** Contrast, status colors for color-blind people, keyboard use, screen widths from phone to large monitor, dropped animation frames.
- **It forgets no corner.** Menus, dialogs, emails, the browser extension and the tab icon each have a line on a list.

## Questions

**Which apps does it work for?** Web apps, dashboards, CRMs, admin panels, internal tools and websites, whatever they are built with. Phone apps too, but there it depends on screenshots from an emulator or from you.

**No app yet?** It looks first and tells you. This skill improves what exists. For an idea or an empty folder it can do the design part: rules, colors and a clickable sample to build from.

**How long does it take?** A small app is a matter of one sitting. A big one needs hours and uses a lot of your plan's limit, because every screen is built and looked at.

**What does it put on my computer?** The helpers go into one folder, `~/.claude/ui-redesign-kit` (about 210 MB, also with Codex and Antigravity). No hooks, no changed settings. Notes and pictures go into `.ui-redesign` in your project, which stays out of git. To remove everything, delete the skill and that folder.

**Can it touch my real data?** It works on a copy with test data. The browser tool also stops the usual requests that send, save or delete something, but it cannot recognize all of them (live connections, for example). So never point it at real data.

**And the sign-in?** You do that yourself or use a test account. The saved sign-in stays in `.ui-redesign/signin.json` on your computer and is deleted at the end.

## For developers

The scripts in [`skills/ui-redesign/scripts`](skills/ui-redesign/scripts) also work on their own:

| Script | What it does |
| --- | --- |
| `look.mjs` | Pictures of a running web app, measured problems, old and new errors, smoothness of animations, main tasks before and after |
| `motion.mjs` | Reads a screen recording and writes down how its interface moves |
| `palette.mjs` | Colors from a logo; a full light and dark set with every contrast measured |
| `inventory.mjs` | Lists what an app can do and how consistent it is, and compares later |
| `install.mjs` | Fetches the helpers |

`examples/rondel` holds both versions of the showcase app: open `before/index.html` and `after/index.html` in a browser. `tests/demo` holds a second practice app with a deliberately bad interface and a small server, for trying the skill: start it with `node tests/demo/server.mjs`, and let the skill loose on a copy of the folder. The tests run on Windows, macOS and Linux:

```
node skills/ui-redesign/scripts/install.mjs --only core,video
node --test tests/scripts.test.mjs
```

Found a mistake, or a redesign that went wrong? Open an issue with a picture and the sentence you typed.

## License

MIT, see [LICENSE](LICENSE). The helpers keep their own licenses. The typefaces in the example, Gabarito and Instrument Sans, are under the SIL Open Font License.
