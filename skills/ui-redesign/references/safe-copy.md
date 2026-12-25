# A safe copy to work in, and the switch

People may be using the app while you redesign it. Work beside it, not in it.

## The copy

1. **Find out how the app runs now.** Is it started from this folder, on which ports, with which database? Look before you start or stop anything. Never stop a program you did not start.
2. **Protect the work.** In a git project with everything committed, make a branch called `ui-redesign`. With uncommitted changes, ask whether to commit them first; never commit them unasked. With no git, copy the project folder beside itself and work in the copy. That question is the only one in this stage.
3. **App in daily use from this folder?** Switching the branch here would change what people see. Use a separate folder instead:
   ```
   git worktree add ../<project>-ui-redesign -b ui-redesign
   ```
   Install its packages there. A new folder made this way holds only committed work: if the main folder has changes that are not committed, the copy is older than the app people see, so settle that first. Keep `.ui-redesign/` and `ui-references/` in the main folder, and always give the scripts the source folder **of the copy**. Comparing the main folder with itself always looks fine.
4. **Keep notes out of git.** Add `.ui-redesign/` and `ui-references/` to `.git/info/exclude`, which changes no project file, or to `.gitignore`. If the user already committed `ui-references/`, leave it as it is.
5. **Never point the copy at live data.** Give it its own ports, its own database, and the project's fake or test mode for outside services. Do not copy live keys into it.

Before the first start, search the code for things that act on their own: backups, scheduled jobs, emails, webhooks, payments, uploads. A test server follows the same plan as the real one and can write into real folders or reach real people. Turn them off or point them at a scratch folder, and check that they are.

No test mode and no way to run it? Fake the answers of the backend in a place that never ships, or look at the live app without pressing anything.

## Test data

Fill the copy through the app's own seed script or its own API, so the data has the right shape. You want: enough rows to scroll, a very long name, something missing, something running, something paused, one problem that needs the user, one empty list. Do it once and keep the script: the data is often lost when the server stops.

## Working without breaking your own tests

- Do not edit files while a long test run reads the same folder. Prepare the change elsewhere, or wait.
- One browser at a time on a computer with 8 GB of memory or less. Two at once give timeouts that look like bugs.
- A failing test: find out whether it failed before you started. Run the full set once at the beginning and write the result down.

## Where things are

Keep a section with this name at the top of `.ui-redesign/BRIEF.md`: folders and branch, how to start the copy, its ports, where its test sign-in is defined (not the password itself), what must not be pressed, and what is running right now. You will need it after a break.

## Switching the live app

Only when the user says so. Then in this order:

1. Is anything running in the live app, such as a job, an import or a sending campaign? Wait or ask.
2. Is there a fresh backup of the data? The redesign should not touch data, but a restart can.
3. Merge the newest live version into the redesign first, settle conflicts there, and run the checks on the combined version. The project may have moved on while you worked.
4. Mark the way back: a git tag on the old version, for example `before-new-look`.
5. Parts that are released on their own (a browser extension, a mobile app, email templates): raise their version number, and write down who has to upload or update what. Until everybody has it, old and new versions must work with the same server.
6. Merge, then build and restart the way the user normally starts it, with their own start file, so it also starts tomorrow.
7. Look, press nothing: does it answer, does the sign-in page show? Ask the user to sign in themselves, then open the main pages with the real data and compare the counts with those from before. For pictures use `login` (its window) and `shots` with a list of its own that has no clicks and no `writes`; never run `tasks`, `sweep` or `feel` on the live app. Do not type their password.
8. Check that each part from step 5 really shows the new version number where it is used.
9. Update the project's own docs where they describe screens, and delete every `signin.json`.
10. Tell them what to do now, what you could not see, and how to go back.

Leave the branch and the copy until they have used the new version for some days, and then ask whether to remove them.
