# Studying references

Write what you learn into `.ui-redesign/BRIEF.md` under "References". For each one, four lines:

- **What it is**, and what the user said they like about it
- **Take:** the idea, with measured values
- **Why it works there:** the reason (how often it is used, what it sits next to, who uses it)
- **Here:** how it changes for this app, or why it does not fit

If the reason does not hold in this app, leave the idea out. A calm landing page is no reason for giant spacing in a contact table that someone scans all day.

## Sort first

Look in `ui-references/`, at files attached to the chat, and at links in the messages. A file can also be a folder of code. If a file will not open, say which one and go on with the rest.

## Logo

`node "SKILL/scripts/palette.mjs" logo "<file>"` prints its real colors. Look at the logo too: round or sharp, heavy or light, playful or strict. Let that guide corners and type, lightly. See `color.md`.

A PNG logo is rarely ready to use. Look at it large, on white and on black: leftovers of a removed background, a pale halo, empty space around the mark. Make a clean, trimmed copy for the app and a small one for the tab icon, and keep the original as it is.

## Website link

Open it only because the user gave the link. Do not sign in, submit or buy anything there.

- With Edge or Chrome installed: `node "KIT/extract-taste/measure.mjs" site <url> .ui-redesign/refs/<name>` gives screenshots and the real fonts, sizes, colors, spacing, corners, shadows and hover changes. Look at every picture before reading the numbers.
- No browser: ask for screenshots.
- Use step 1 of that helper only. Do not build its canvas.

## Screenshot

Look at the picture first and describe the layout in words: what leads, what is grouped, how dense it is, where the color goes. For exact values use `measure.mjs image <file> <folder>` for the palette and a ruled grid, `crop` to zoom and `pick` for one color. Divide by the picture's scale: a 2880px wide picture of a 1440px screen is 2x.

## Video or screen recording

This is the richest reference. Do not judge it from a few stills.

1. `node "SKILL/scripts/motion.mjs" study "<video>" .ui-redesign/refs/<name>`
2. Read `report.md`, then open **every** `overview` sheet, then the `screen` stills, then the `move` strips.
3. For each movement that matters, write down: what sets it off, what moves and from where, how long, which curve, what stays still, and how it leaves. The report measures length, curve and the side it comes from. You supply the meaning by looking.
4. Need a closer look? `motion.mjs frames "<video>" <folder> --from 3.2 --to 3.9` gives every single frame between two times.
5. Study the `screen` stills like screenshots for layout, type and color.

6. Fill the motion list in `motion.md` from it, with the measured lengths as they are. Several references often share the same moves: that is the feel the user likes.

Then add what a recording cannot show: keyboard, focus, reduced motion, what happens when it is interrupted.

Notice what does **not** move. Good tools leave most changes instant, and that restraint is part of the reference.

**Templates and products of others:** many references are paid templates. Say so in your notes and take ideas only: no code, names, photos or artwork.

**A video with design tips** (a reel, a talk): the words matter as much as the picture. Read the subtitles from the stills, write each tip down as a rule, and check it against this app before you use it. Tips are made to impress in ten seconds: a button that follows the mouse suits a landing page and annoys in a tool.

**A YouTube link, a long video, or one where someone talks:** use the `watch` helper first (missing? `install.mjs --only video` brings it, so do not send the user to install anything) to find the useful minutes, with `--engine local`. Its frames are at most two a second, which is fine for layout and useless for timing an animation. For timing, cut that part out and run `motion.mjs` on it. With a Gemini key `watch` can upload the video to Google: only do that if the user says yes. Downloading needs yt-dlp. If the site refuses, ask for a screen recording instead.

**Low frame rate:** the report says so. Then treat lengths as rough and use the values from `emil/animate` instead.

## Code or a design folder

Read the values from the files; they beat any measurement. Look for tokens, theme files, Tailwind config and component styles. Take values and structure. Copy code only when it is the user's own or its license allows it.

## "Make it the same as this"

Match layout, spacing, type sizes, color roles and motion as closely as the app's own content allows. Compare side by side and list what does not match until the list is empty. Keep the user's name, logo, words and pictures. Use a free typeface close to theirs if the original needs a license. Tell the user in one line that a look very close to another company's product can be a legal risk if they publish it.

## Several references that disagree

Give each one a job ("the table from A, the motion from B, the color from the logo"), and put that in the plan. Never average them.
