# Looking at the app

**In this file:** the page list, pictures, states, measuring, finding old bugs, main tasks, side by side, other ways to look, mobile, when you cannot see it, how to read a picture.

You must see what you build. For web apps `scripts/look.mjs` does the regular work with the Edge or Chrome that is installed. Run it; you do not need to read it.

## The page list

Write `.ui-redesign/pages.json` once. It makes the "before" and the "after" pictures. When the redesign changes a control, change the click in this list and **keep the name of the entry**: pictures and tasks are compared by name. Leave the ids and names of controls as they are where you can; the project's own tests may need them too.

```json
{
  "base": "http://localhost:3000",
  "login": { "path": "/login", "steps": [{ "type": ["#email", "$TEST_EMAIL"] }, { "type": ["#password", "$TEST_PASSWORD"] }, "button[type=submit]"] },
  "allow": ["/api/search"],
  "dark": { "theme": "dark" },
  "pages": {
    "contacts": "/contacts",
    "sign-in": { "path": "/login", "signedOut": true },
    "not-found": { "path": "/no-such-page", "expect": "404" },
    "contact-open": { "path": "/contacts", "click": ["tbody tr"] },
    "contacts-filter-menu": { "path": "/contacts", "click": ["role=button[name='Filter']"] }
  },
  "tasks": {
    "send-message": { "path": "/contacts", "do": ["tbody tr", { "type": ["#message", "Hello"] }, "role=button[name='Send']"] }
  },
  "moves": {
    "open-contact": { "path": "/contacts", "do": "tbody tr" },
    "close-contact": { "path": "/contacts", "first": ["tbody tr"], "do": { "press": "Escape" } }
  }
}
```

- **pages:** every screen, and every menu, dialog and panel that opens, as its own entry with the clicks that lead there. `signedOut` opens it as a visitor: sign-in, sign-up, forgotten password.
- **moves:** every change that is animated or should be. `first` gets there, `do` is the one step that is measured.
- **A step** is a Playwright selector to click, or `{"type": [selector, text]}`, `{"press": "Escape"}`, `{"hover": selector}` or `{"wait": 500}`. Text that starts with `$` comes from the environment.
- **expect:** part of an error that belongs on this page, such as `"expect": "401"` for a wrong password.
- **login:** only for a test account of the copy. Without `steps`, `look.mjs login` opens a window in which the user signs in themselves. Never ask for their real password. The sign-in is saved as `signin.json` beside the list: it works like a password, so keep it out of git and delete it at the end.
- **base** plus the path is the address, so a base such as `http://localhost:3000/app` works. Addresses with `#/` work too.
- **light, dark:** what the app stores in `localStorage` for its theme. Leave them out when it follows the system.
- **Writing is blocked.** Every POST, PUT, PATCH and DELETE is stopped and listed at the end. `allow` lets a POST through that only reads, such as a search, or that renews the sign-in. Give its exact path. GraphQL works too: queries pass, changes stay blocked.
- **Not blocked:** links that change something with a plain GET (`/logout`, `/delete?id=1`), live connections (WebSocket; some frameworks send every click that way, and the tool names them at the end), and the steps of `login`. So the copy needs test data in any case.
- **`"writes": true`** turns the blocking off, for throwaway data only. You also need it when the backend is faked with a service worker, such as MSW.

## Pictures

```
node "SKILL/scripts/look.mjs" login .ui-redesign/pages.json
node "SKILL/scripts/look.mjs" shots .ui-redesign/pages.json .ui-redesign/before --widths 1366,390 --themes light,dark
```

Give the data a fresh start before every round of pictures: your own clicks use it up, and then the "after" shows a problem as solved. Open the `sheet-*.jpg` first to see all screens together: do they belong to one product? Then the single pictures at full size. `--only contacts,home` limits it, `--full` takes whole pages. One HTML file works as well: `look.mjs shots .ui-redesign/color/preview.html .ui-redesign/color --widths 1100 --full`. Problems such as errors and pages that are too wide are printed at the end.

**Which sizes:** the user's own screen first, then 1440 and 390, and 768 and 1920 where the layout changes. Many people work on 1366 by 768, where a header that looks modest on yours eats a third of the list. To find theirs on their own computer: `Get-CimInstance Win32_VideoController | Select-Object CurrentHorizontalResolution, CurrentVerticalResolution` (Windows) or `system_profiler SPDisplaysDataType` (Mac).

## States

Empty, broken, slow and very full pages are where a redesign looks unfinished, and test data rarely has them. Fake the answer of one address, for one page only:

```json
"contacts-empty":  { "path": "/contacts", "fake": { "/api/contacts": { "body": [] } } },
"contacts-broken": { "path": "/contacts", "fake": { "/api/contacts": { "status": 500 } } },
"contacts-slow":   { "path": "/contacts", "fake": { "/api/contacts": { "delay": 20000 } } }
```

`body` is what the server would answer: copy its real shape, and make it 300 rows long for "very full". This works for requests that the browser makes. For pages that the server fills in, change the test data instead.

## Measuring

```
node "SKILL/scripts/look.mjs" check .ui-redesign/pages.json --widths 1366 --themes light,dark
node "SKILL/scripts/look.mjs" feel .ui-redesign/pages.json .ui-redesign/shots/moves
```

`check` goes through every page at the first width; more widths, and always 390 and 320, are tried for things that stick out or get cut off, and it names what does. It covers contrast and names with axe-core, visible keyboard focus, things that cover the focus, sideways scrolling on a phone, script errors, and signs of a generic look (pale tags, colored sentences, uneven cards, boxes in boxes, lone icons). "To fix" is measured. "To look at" needs your judgment. Automatic checks find roughly half of all accessibility problems, so a clean result is not a proof. `feel` is explained in `motion.md`.

## Finding old bugs

```
node "SKILL/scripts/look.mjs" sweep .ui-redesign/pages.json --save .ui-redesign/before-sweep.json
node "SKILL/scripts/look.mjs" sweep .ui-redesign/pages.json --compare .ui-redesign/before-sweep.json
```

It starts from the page list, follows the links, and presses every tab, column head, filter, menu and export once: script errors, failed requests, pages that go blank. Requests that write are blocked even with `"writes": true` (only `allow` gets through), and buttons and links named delete, send, pay, sign out and the like are left alone and listed: try those by hand. A button that changes something with a plain GET is not recognized, so test data only. With `--compare`, old errors and new ones are listed apart; an old error with new wording counts as new. It presses one thing at a time and not every combination, only the first row of a table, at most 60 pages, and says when it stopped early.

## Main tasks

```
node "SKILL/scripts/look.mjs" tasks .ui-redesign/pages.json --save .ui-redesign/before-tasks.json
node "SKILL/scripts/look.mjs" tasks .ui-redesign/pages.json --compare .ui-redesign/before-tasks.json
```

Each task starts on a fresh page with the same sign-in. The tool notes every request that writes, with its content, plus downloads, what the browser stores, and where the task ends. Requests are noted even when they are blocked, but a task that needs the answer to go on needs `"writes": true` and throwaway data, freshly filled before each run. Something under "before" that is missing now is a lost function until you can explain it. A GET that is gone can be fine when the screen still shows the right thing.

## Side by side

```
node "SKILL/scripts/look.mjs" pair .ui-redesign/before .ui-redesign/after .ui-redesign/before-after.jpg --only home,contacts
```

## Other ways to look at a web app

- **A browser tool already in this session,** such as the preview pane in the Claude desktop app, or Chrome when it is connected. Good for clicking through by hand and for showing the copy to the user.
- **The helper browser in the kit,** for a longer session with one page: `node "KIT/tools/node_modules/@playwright/cli/playwright-cli.js" --help`. It can also record a video at 60 frames a second, which `motion.mjs study` reads like a reference.
- **The user.** Ask for one screenshot at a time and say exactly which screen.

If the app needs a backend you cannot run, fake the answers with realistic sample data in a place that never ships.

## Mobile

- **Expo or React Native:** the fastest look is the web version (`npx expo start --web`) if the app supports it. It shows layout and color, not native feel.
- **Android emulator or a phone on USB:** `adb exec-out screencap -p > shot.png`, and `adb shell screenrecord /sdcard/a.mp4` for motion. In Windows PowerShell use `adb shell screencap -p /sdcard/s.png` then `adb pull /sdcard/s.png`, because `>` damages the picture.
- **iOS simulator, Mac only:** `xcrun simctl io booted screenshot shot.png` and `xcrun simctl io booted recordVideo a.mov`. On Windows ask for screenshots from the phone.

## When you cannot see it

No browser, no simulator and nobody to send a screenshot. Do not stop, and do not pretend:

- Build from measured values only: tokens, the spacing scale, the page skeletons. Take no visual risks.
- Try the main tasks in the project's own tests. If it has none, write a throwaway test outside the project with a fake page and a fake server, and check that every button still sends the same data.
- Work out sizes from the code for the narrowest and widest screen, and measure contrast with `palette.mjs check`.
- Put "Not seen" at the top of the report, with a list of screens for the user to look at first.

## Reading a picture

Look before you think about code, in this order:

1. Squint: what do you see first, second, third? Is that the right order for this screen?
2. Edges: do things line up on a few shared lines?
3. Gaps: can you see the groups without reading? Are there holes?
4. Color: where does the accent pull the eye, and should it?
5. Text: anything cut off, too small, too faint, wrapping badly?
6. Sense: do the numbers and states on this screen agree with each other?
7. Corners: the top right, the open menu, the empty part. Did anybody work there?
8. Next to the last picture and the reference: what is better, what is worse, what does not match?

Write down specific differences ("the gap above the table is twice the one below"), never "looks better".
