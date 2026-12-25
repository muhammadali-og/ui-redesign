# The build loop

For each roadmap step:

1. **Say** what will change and what must not.
2. **Open** the helper that owns the job (skill map), and `DESIGN.md`.
3. **Build** the smallest complete version. Use the project's own framework, components and naming. No new dependency without a yes in the plan.
4. **Run** the project's own checks: type check, lint, tests, build. Fix what you broke. Never change a test only to make it pass.
5. **Look** at it: `look.mjs shots` for the screens this step touched, then read the pictures in the order `looking.md` gives.
6. **Fix** the three worst differences and look again. Stop after about three rounds. If it is still wrong, the plan is wrong: change the system, not the pixel. Newer is not always better: if an earlier round looked better, go back to it.
7. **Use** it: click through what this step touched, with mouse and keyboard, on test data. What happens to the list, the counts and the focus after the action? A thing that was approved and leaves the list must hand over to the next one.
8. **Tick** the step in `ROADMAP.md` and its rows in `COVERAGE.md`, commit if git is on, and give the user one line, with a picture at the steps that changed how things look.

Stop and ask only when a choice would change what the app does, cost money, add a big dependency, or go against something the user said.

## Get a second pair of eyes

You will like your own work too much. After the lead screen (step 4) and at the end, give the pictures to a fresh subagent that has not seen the code or your reasoning. If you cannot start one, do the review yourself in a separate pass and say so. Give it this:

> You are a demanding product designer. Look at these screens [paths], the references [paths] and DESIGN.md. The users are [who], and they come to do [what]. First walk through these tasks, three for each main screen: [tasks]. For each, say where you would click, where you hesitate, and what you miss to decide. Do not be polite. List what is wrong, worst first, at most ten: where it is, what a user would trip over or find cheap, and the fix. Check:
> - Is the most important thing first? Would you know that this is this product with the logo hidden?
> - Do the screens contradict themselves? Two numbers for the same thing, a state that says "blocked" next to a list that says "working", a finish time on something that is paused.
> - Are there dead ends? A greyed button without a reason, an empty result without a next step.
> - Does the same decision look the same everywhere?
> - Which places only got new colors? Look at menus, dialogs, corners, forms.
> - Is anything misaligned, crowded, faint, repeated or decorative? Does an icon or a word need explaining?
> - Does anything look machine-made?
>
> Then name three things to keep. Look only: change no files, start no servers or browsers, start no other agents.

Its report is an opinion about pictures. Confirm each point in the code or on the screen, fix what is right, and write down why you disagree with the rest. Two review rounds at most.

## Final checks

- [ ] `inventory.mjs <source folder of the copy> --compare .ui-redesign/before.json` reports nothing missing, or each missing thing is explained, and everything it lists as moved was clicked through
- [ ] type check, lint, tests and build pass, or failed the same way before you started
- [ ] `look.mjs tasks --compare .ui-redesign/before-tasks.json` says *same* for every main task, or the difference is explained
- [ ] `look.mjs shots` at the user's own screen size, 1440, 768 and 390, in light and dark if both exist: every picture looked at, no error, nothing too wide; also one pixel below and above each width where the layout changes, with a side panel open
- [ ] `look.mjs sweep --compare .ui-redesign/before-sweep.json`: nothing new
- [ ] `look.mjs check` with `--widths 1440,1920,1024,768` in light and dark: nothing left under "To fix", and every point under "To look at" fixed or explained
- [ ] everything reachable by keyboard, dialogs give the focus back to what opened them, and nothing covers the focused control
- [ ] whatever can be dragged also works without dragging, and every target is at least 24 by 24 pixels
- [ ] worst-case content tried (the catalog in `emil/break-ui`, faked as `looking.md` shows under "States"): long names, no data, thousands of rows, a missing picture, a server that is slow or answers with an error
- [ ] `look.mjs feel` on every move of the motion list, once more with `--reduced`
- [ ] `web-guidelines/references/command.md` run over the changed files (web)
- [ ] every row of `COVERAGE.md` says what got better, and `look.mjs seen` finds a picture for each
- [ ] the second pair of eyes has nothing serious left
- [ ] `DESIGN.md` says what was really built

**Phone apps:** `look.mjs` cannot open them. Take screenshots as `looking.md` shows, in both themes and with the largest text size, go through the main tasks with VoiceOver or TalkBack, measure contrast with `palette.mjs check`, and record a video of the moves for `motion.mjs`.

Anything you could not check goes in the report in plain words. Never tick a box you did not run. A check that could not run is not a check that passed.
