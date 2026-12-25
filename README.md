# UI redesign

**One skill for [Claude Code](https://claude.com/claude-code) that redesigns an app you already have: the look, the usability and the animations, without breaking what it does.**

There are many good design skills. Finding them, installing each one and knowing which to trust when they disagree is work. This skill brings fourteen helpers along, says which one decides what, and adds what they lack: a safe copy, measured checks, and proof that everything still works.

![The contacts page of the practice app before and after the redesign](docs/before-after-contacts.webp)

*The practice app that comes with this skill, before and after. Same data, same functions. The new table puts name and city together, shows the status without colored pills, and offers the next step in the row. All names and numbers are made up.*

## Install

**As a plugin.** Type these two lines in Claude Code:

```
/plugin marketplace add muhammadali-og/ui-redesign
/plugin install ui-redesign@ui-redesign
```

Then start it with `/ui-redesign:ui-redesign`, or just ask Claude to redesign your app.

**Or as a personal skill.** Tell Claude Code:

> Download https://github.com/muhammadali-og/ui-redesign and copy its folder `skills/ui-redesign` into my personal skills folder (`.claude/skills` in my home folder).

Then start it with `/ui-redesign`. If the command does not show up, start a new session.

You need [Node.js](https://nodejs.org) 18 or newer, and Chrome or Edge for web apps. The rest is fetched on the first run. If a job needs one more program, such as Python for the palette library, Claude tells you and gives you the command.

## How it goes

| | You | Claude |
| --- | --- | --- |
| 1 | Open your project and type the command once | Starts a test copy, takes pictures, writes down what the app can do, and finds the worst problems and old bugs |
| 2 | Answer five questions. "You choose" is always fine | Studies your logo, links, screenshots and videos |
| 3 | Click through a sample of your busiest screens, and say go | Plans every screen: what comes first, what goes, what gets easier |
| 4 | Try the finished copy and say what you do not like, in plain words | Builds screen by screen, looks at each one, measures it, corrects it |
| 5 | Say "switch it" | Moves the new look into the live app, and leaves a way back |

**Works for** web apps, dashboards, CRMs, internal tools and websites. Phone apps too, but there Claude depends on screenshots from an emulator or from you.

**No app yet?** Claude looks first and tells you. This skill improves what exists. For an idea or an empty folder it can do the design part: rules, colors and a clickable sample to build from.

## Show it what you like

![The redesigned practice app in motion](docs/motion.webp)

Videos are the best reference. Put them into the folder `ui-references` that Claude makes in your project:

- **A screen recording** of an app whose animations you like. Record at 60 frames a second and do each action twice. Claude goes through it frame by frame and measures what moves, how far and how long.
- **A reel or clip with design tips.** Claude reads the tips and uses the ones that fit your app.
- **Links and screenshots:** one for your busiest screen, one for tables or lists.

What it needs to watch videos comes with the skill.

## What it brings along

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

![The mailboxes page of the practice app before and after the redesign](docs/before-after-mailboxes.webp)

*Another page of the practice app: the problem and its button stand where they belong, and nothing leaves holes.*

## Good to know

- **Type the command once per chat.** After that, just talk. On another day, type it again and it goes on where it stopped.
- **Only one part?** Say so: `/ui-redesign only the animations`.
- **It takes a while.** A small app is a matter of one sitting. A big one needs hours and uses a lot of your Claude limit, because every screen is built and looked at.
- **On your computer:** the helpers go into one folder, `~/.claude/ui-redesign-kit` (about 210 MB). No hooks, no changed settings. Notes and pictures go into `.ui-redesign` in your project, which stays out of git. To remove everything, delete the skill and that folder.
- **Test data only.** The browser tool stops the usual requests that send, save or delete something, but it cannot recognize all of them (live connections, for example). That is why the skill works on a copy.
- **Sign-in:** you do that yourself or use a test account. The saved sign-in stays in `.ui-redesign/signin.json` on your computer and is deleted at the end.

## For developers

The scripts in [`skills/ui-redesign/scripts`](skills/ui-redesign/scripts) also work on their own:

| Script | What it does |
| --- | --- |
| `look.mjs` | Pictures of a running web app, measured problems, old and new errors, smoothness of animations, main tasks before and after |
| `motion.mjs` | Reads a screen recording and writes down how its interface moves |
| `palette.mjs` | Colors from a logo; a full light and dark set with every contrast measured |
| `inventory.mjs` | Lists what an app can do and how consistent it is, and compares later |
| `install.mjs` | Fetches the helpers |

`tests/demo` holds the practice app with its deliberately bad interface. Start it with `node tests/demo/server.mjs`, and let the skill loose on a copy of the folder. The tests run on Windows, macOS and Linux:

```
node skills/ui-redesign/scripts/install.mjs --only core,video
node --test tests/scripts.test.mjs
```

Found a mistake, or a redesign that went wrong? Open an issue with a picture and the sentence you typed.

## License

MIT, see [LICENSE](LICENSE). The helpers keep their own licenses.
