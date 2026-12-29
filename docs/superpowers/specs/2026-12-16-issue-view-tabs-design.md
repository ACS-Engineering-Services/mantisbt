# Issue page: New view and Old view tabs

## Why
The issue page (view.php) is the stock ACE table. The user wants it to match the redesigned
pages (Report Issue, My View): a cleaner New view, with the stock page kept as an Old view tab.

## Goals
- Two tabs above the issue: New view (opens first) and Old view (the stock page, unchanged).
- Every action works the same in both: Edit, Assign, Change Status, Monitor, Stick, Clone,
  Close, Move, Delete, tags, relationships, monitors, notes, attachments, history.
- No field lost: custom fields and plugin rows show in the New view too.

## Non-goals
- No core file changes, no server-side changes. Plugin only (ModernTheme).
- No remembering the last tab.

## Approaches
1. **Move the stock nodes into a new layout, move them back for Old view (picked).** Same as
   report_issue_form.js. Forms, ids, anchors and ACE handlers keep working; nothing is sent twice.
2. Clone the stock nodes into the New view. Rejected: duplicate ids and forms, two copies of state.
3. Rewrite bug_view_inc.php. Rejected: core change, and the user asked to keep functioning the same.

## Design
- Header: issue id, summary as title, badges for status, priority, severity (display copies).
  Below it: the stock toolbox (reminder, jump links, prev/next) and the action buttons, moved.
- Main column: Description, Steps to reproduce, Additional information, Attachments,
  then Activities (notes), Add note, History, and any other stock box.
- Sidebar: Details (every label/value pair from the stock table: project, category, reporter,
  assigned, dates, versions, custom fields, plugin rows), Tags (with the attach form),
  Relationships, Monitoring.
- Below 992px wide the sidebar drops under the main column.

## Left to the builder
Exact spacing and colours, using the theme variables already in theme.css.
