# Change Status and Assign as dialogs (New view)

Approved 2026-12-17.

## Why
Edit mixed two jobs: changing the issue's details and moving it through the workflow. Status changes
should carry a reason, so they get their own button and a required note. Assigning gets a dialog too.

## What
- Issue page, New view header: **Edit** (blue) · **Change Status** · **Assign** · **More**. Each button
  shows only when the stock page offers that action to the user.
- **Change Status** opens a dialog: "New status" list (the statuses the stock form allows; resolved /
  closed disabled while child issues are open), then the fields Mantis asks for that status (taken from
  `bug_change_status_page.php`, so resolution, duplicate ID, handler, fixed in version, required custom
  fields and access rules stay Mantis's). Resolutions are filtered to the ones that fit the status.
  The note is required. Saving posts to `bug_update.php` as the stock page does.
- **Close / Reopen** in More open the same dialog with that status picked.
- **Assign** opens a dialog: the stock assign list, an optional note, and a hint when assigning will
  also set the status to "assigned".
- Escape, ✕ and Cancel close a dialog; focus returns to the button.
- **Edit page, New form**: no Status, Resolution or Assigned To (they are sent unchanged). Fixed in
  Version moves to "Version & environment". The Old form keeps every field.
- Old view: unchanged (stock buttons and status page; note stays optional there).

## Approaches
1. **Load the stock status page's form into the dialog (picked).** Mantis keeps deciding which fields
   each status needs; nothing is rebuilt by hand.
2. Build the dialog fields in JS from rules sent by PHP: duplicates Mantis logic, drifts on upgrade.
3. Keep linking to the status page: not a dialog.

## Left to the builder
If the form cannot be loaded, the button falls back to opening the stock status page.
