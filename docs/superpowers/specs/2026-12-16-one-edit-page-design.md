# One Edit page for the New view

## Why
The New view sends people to too many pages: Edit, Change Status, and Assign each change the issue in a
different way, and the status page repeats the whole issue under its form. The user wants it simple:
one Edit page where every change is made. The Old view stays exactly as it is.

## Goals
- New view issue header: `[Edit]` `[More ▾]` only.
- The Edit page (`bug_update_page.php`) gets **New form** / **Old form** tabs, like Report Issue.
  Edit from the New view opens New form; Edit from the Old view opens Old form (the stock page as today).
- Status, resolution, assignee and fixed-in version are changed on the Edit page, at the top of New form.

## Non-goals
- No new PHP page and no change to how Mantis saves (`bug_update.php`, `bug_change_status_page.php` stay).
- No change to the Old view, the Old form tab, or permissions.

## Anti-goals (a failure even if it works)
- Any function lost for anyone. A user who can assign or change status but has no Edit rights keeps those
  actions: for them Assign and Change Status move into More instead of disappearing.
- A field sent twice, or a field (custom, plugin) missing from New form.

## Approaches
1. **Tabs on the stock Edit page (picked).** Same pattern as `report_issue_form.js`: the stock rows move into
   New form sections and back, so the real form, its security token, custom and plugin fields keep working.
2. A new plugin PHP edit page. Rejected: it would copy Mantis's edit logic (permissions, custom fields,
   plugin fields) and break on Mantis updates.

## Design
**View Issue, New view header**
- `Edit` stays. `Assign` and `Change Status` menus are removed from the header.
- More: Monitor / End Monitoring, Stick / Unstick, Clone, Close, Reopen, Move, Delete (whatever the stock
  toolbar offers the user). Assign and Change Status appear in More only when the user has no Edit button.
- Edit from the Old view carries `#old` so the Edit page opens Old form.

**Edit page, New form tab (opens first)**
```
#0001219  Profile page needs an empty state            [Cancel] [Update]
Status & assignment   Status  Resolution  Assigned To  Fixed in version
Details               Category  Severity  Priority  Reproducibility  View status  Due date  versions ...
Describe the issue    Summary  Description  Steps to reproduce  Additional info
More details          every row not listed above (custom fields, plugin fields)
Add a note (optional) closed box, opens on click
                                                        [Cancel] [Update]
```
- Cancel goes back to the issue (`view.php?id=N`).
- The stock notes list under the form is hidden in New form, shown in Old form.

**Change Status page** (reached from the New view only via More → Close / Reopen)
- When opened from the New view, the copy of the whole issue under the form is hidden; from the Old view
  it stays.

**Errors** show as a toast (already built).

## Left to the builder
- Exact section for rare rows (platform/OS/build, sponsorship): Details if a known field, else More details.
- How the Change Status page knows it came from the New view (a `#new` mark on the Close/Reopen form action).

## Update: organized New form (approved 2026-12-16)
- Title, then one read-only line: project · reported by · submitted · updated (ID / project / date cells stay in
  the stock table, Old form only).
- Two columns: left "What's the issue" (summary, description that grows, steps and additional info folded
  behind "+ Add ..." while empty), More details, Add a note; right Status, Classification, Version & environment,
  two fields to a row. Phones and tablets: one column, Status first.
- Save bar stuck to the bottom: "No changes yet" / "You have unsaved changes", Cancel, Save changes; the browser
  warns before leaving with unsaved changes.

## Update: save rules and one column (approved 2026-12-16)
- New form follows bug_update.php's save checks (sent as #mt-edit-rules): resolutions that fit the status, with
  an automatic pick when the status changes; resolved / closed disabled while child issues are open; custom
  fields required at resolved / closed; a note required with time spent when time_tracking_without_note is OFF;
  a hint when assigning will also set "assigned". Close / Reopen from the New view filter resolutions the same way.
- One column of cards, four fields to a row, same height; no status colour square. Old form unchanged.
