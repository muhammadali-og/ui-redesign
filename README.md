# UI redesign

A skill for [Claude Code](https://claude.com/claude-code) that gives an app you already have a new look, better usability and real animations, without breaking what it does.

You bring a working app and, if you like, a logo and screen recordings of apps you enjoy. Claude studies them, plans the redesign, builds it on a safe copy, checks every screen in a real browser, and lets you try it. Your live app changes only when you say so.

![The demo app before and after](docs/before-after.jpg)

*The demo app in `tests/demo`, redesigned by Claude with this skill in one go: no logo, no references, no corrections from a person. All names and numbers are made up.*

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

You need [Node.js](https://nodejs.org) 18 or newer, and Chrome or Edge for web apps.

## Use

1. Open your project in Claude Code and type the command. Claude starts your app as a test copy, takes pictures and finds the worst problems.
2. Answer five questions: logo, colors, references, how close, how far. "You choose" is always a fine answer. Put your files in the `ui-references` folder Claude makes.
3. Look at the sample and the plan, and say go.
4. Try the finished copy, press everything, and say what you do not like. Plain words are enough.
5. Say "switch it" when you are happy.

Good to know:

- **Show, don't describe.** A screen recording of an app you like is worth more than any adjective. Record at 60 frames a second and do each action twice. Claude measures how things move, frame by frame.
- **Only one part?** Say so: `/ui-redesign only the animations`.
- **Another day?** Open the project and type the command again. It goes on where it stopped.
- **It takes a while.** A small app is a matter of one sitting. A big one needs hours and uses a lot of your Claude limit, because every screen is built and looked at.

## What makes it different

- **It checks that nothing broke.** Before the first change it does your app's main tasks and writes down what the app sends, downloads and stores. At the end it does them again and compares. It also lists the screens, actions, fields and data calls it finds in the code.
- **It looks.** Pictures of every screen, on your screen size and on a phone, before and after.
- **It measures.** Contrast, keyboard use, pages that are too wide, dropped animation frames, and signs of a generic look such as pale tags, uneven cards and lone icons.
- **It takes motion seriously.** Animations from your recordings are measured and rebuilt, each with a way in and a way out.
- **It leaves no forgotten corners.** Every menu, dialog and corner has its own line on a list, and the work is done when the list is.
- **It lets one expert decide each thing.** There are many good design skills, and they contradict each other. This one fetches the best ones and says who decides what.

## What it does on your computer

- The first run downloads the helper skills from their makers' GitHub pages and a few tools from npm into one folder, `~/.claude/ui-redesign-kit` (about 210 MB). The versions are fixed, so you get what was tested. It installs no hooks and changes no settings.
- It works on a branch or a separate copy of your project. Notes and pictures go into `.ui-redesign`, which stays out of git.
- The browser tool stops the usual requests that send, save or delete something. It cannot recognize all of them (live connections, for example), which is why the skill works on a copy with test data.
- If your app needs a sign-in, you do that yourself or use a test account. The saved sign-in stays in `.ui-redesign/signin.json` on your computer. Delete it when you are done.
- To remove everything, delete the skill and the folder `ui-redesign-kit` in your `.claude` folder.

## The tools on their own

Everything in [`skills/ui-redesign/scripts`](skills/ui-redesign/scripts) also works without the skill:

| Script | What it does |
| --- | --- |
| `look.mjs` | Pictures of a running web app, measured problems, smoothness of its animations, and a before and after comparison of its main tasks |
| `motion.mjs` | Reads a screen recording and writes down how its interface moves |
| `palette.mjs` | Colors from a logo; a full light and dark set with every contrast measured |
| `inventory.mjs` | Lists what an app can do and how consistent it is, and compares later |
| `install.mjs` | Fetches the helpers |

## Try it, test it, improve it

`tests/demo` holds a small made-up sales app with a deliberately bad interface. Start it with `node tests/demo/server.mjs`, and let the skill loose on a copy of the folder.

```
node skills/ui-redesign/scripts/install.mjs --only core,video
node --test tests/scripts.test.mjs
```

Found a mistake, or a redesign that went wrong? Open an issue with a picture and the sentence you typed.

## Credits and license

MIT, see [LICENSE](LICENSE). The skill stands on the work of many others, and downloads their files instead of copying them. Every one of them is named with its license in [credits.md](skills/ui-redesign/references/credits.md).
