# Issue page New view / Old view Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tabs on view.php: a two-column New view (first) and the stock page as Old view.

**Architecture:** One deferred script in the ModernTheme plugin, built like report_issue_form.js:
each stock node gets a comment marker, moves into the New view layout, and moves back to its
marker when Old view opens. Uses MTComponents.tabContent and MTComponents.cardContent.

**Tech Stack:** Plain ES5 JS, CSS in theme.css, PHP hook in ModernTheme.php.

**Spec:** docs/superpowers/specs/2026-12-16-issue-view-tabs-design.md

## Global Constraints
- Plugin files only; no core file edits.
- New view is tab 0 and opens first; Old view is the stock page.
- Nothing cloned that holds a form or an id; display copies only for header badges.

## Review Focus
- Switching New -> Old -> New leaves every moved node in place (count of forms on the page unchanged).
- Custom fields and plugin rows (EVENT_VIEW_BUG_DETAILS) appear in Details.
- Hidden fields (empty th) do not show as empty rows.
- An issue with no notes, no attachments, no tags still renders.
- Jump to Notes / History anchors still scroll to their boxes.

---

### Task 1: Issue view tabs

**Files:**
- Create: `plugins/ModernTheme/files/view_issue_layout.js`
- Modify: `plugins/ModernTheme/ModernTheme.php` (load script on view.php and bug_view_advanced_page.php)
- Modify: `plugins/ModernTheme/files/theme.css` (`#mt-issue-new` styles)

- [ ] **Step 1:** Load the script from `resources()` for those two pages, same form as report_issue_form.js.
- [ ] **Step 2:** In the script: find the details `.widget-box` (the one holding `td.bug-id`), its `.row`;
  build header (id, summary, status/priority/severity badges), actions bar (stock toolbox + tfoot buttons),
  main column (text rows, attachments row, notes, add note, history, unknown boxes),
  sidebar (Details pairs, Tags rows, #relationships, #monitors). Tabs: New view / Old view.
- [ ] **Step 3:** CSS: grid `minmax(0,1fr) 340px`, single column under 992px.
- [ ] **Step 4: Verify** in the browser on :8081 view.php?id=1: New view renders; switch to Old view
  and it matches the stock page; switch back; `document.forms.length` same in all three states;
  Add note, Monitor, and a tag attach still post (check one).
- [ ] **Step 5: Commit** the three files plus spec and plan.
