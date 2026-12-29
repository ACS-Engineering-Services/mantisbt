# Change Log, Roadmap and Summary Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Change Log, Roadmap and Summary pages a modern New view, with the stock page kept in an Old view tab.

**Architecture:** Two deferred scripts in the ModernTheme plugin read the server-rendered page, build the New view from the existing `MTComponents`, and move the untouched stock markup into the Old view tab. Same pattern as `view_issues_table.js`. Change Log and Roadmap print the same markup, so they share one script.

**Tech Stack:** Plain ES5 JavaScript, CSS variables from `theme.css`, the `resources()` hook in `ModernTheme.php`.

**Spec:** No separate document. The request was: "redesign page change log, roadmap and summary modern, use all reusable components, and use tab content to switch old design and new design". The Design section below records what was decided from it.

## Design

**All three pages:** `tabContent` with **New view** (tab 0, opens first) and **Old view** (the stock page). Above the tabs, a "Quick view" card: `cardContent` holding a `dashboardGrid` of `dashboardCard`s.

**Change Log / Roadmap, New view** (changed on 2026-12-23: the user asked for these two pages to work like Summary, one table with a second filter): one `viewCard` (`#mt-version-table`) with a "Version" select (`#mt-version-by`) in the card header.
- Options: "All versions" first, then one group per project with its versions in stock order. With only one version on the page, "All versions" is left out.
- All versions: every issue in stock order, with columns ID, Project (only with more than one project), Version, Status, Category, Summary, Assigned to. Project, Version, Status and Category can be filtered.
- One version: the card title is the stock title ("Project - Version"). Above the table: release date, description if any, the Roadmap's progress bar with "x of y issue(s) resolved", and the three stock buttons. No Project and Version columns.
- The table always has its toolbar and footer, with an Actions menu (CSV). The choice is not stored.

**Summary, New view** (changed on 2026-12-23: after seeing the first version, 15 cards in three inner tabs, the user asked for one table with a filter for what it shows): one `viewCard` (`#mt-summary-table`) holding one `dataTable`, chosen with a "View by" select (`#mt-summary-by`) in the card header. Opens on "Overview" (added on 2026-12-23 at the user's request): the rows of the eight stock tables that share the open, resolved, closed, total, resolved ratio and ratio columns (0 project, 1 status, 2 severity, 10 priority, 9 resolution, 3 category, 5 developer, 11 reporter), with a "Group" column (the stock table's first header, filterable) and a "Name" column before those six. A table without 7 header cells is left out of it. Every other option is one stock table, titled and labelled with its first header. The table always has its toolbar and footer, with an Actions menu (CSV of the rows shown). The choice is not stored. Option groups:

| Group | Stock tables, by position on the page (0-based) |
|---|---|
| Issues | 0 project, 1 status, 2 severity, 10 priority, 9 resolution, 3 category |
| Activity | 6 date, 7 most active, 8 longest open, 4 time stats |
| People | 5 developer, 11 reporter, 12 reporter effectiveness, 13 reporter by resolution, 14 developer by resolution |

## Global Constraints

- Plugin files only (`plugins/ModernTheme/`); no core file edits.
- ES5 syntax, tabs, spaces inside parentheses, like the scripts already there.
- Stock nodes are moved into Old view, never cloned whole. New view clones only links, icons, text and the progress bar, and never an `id`.
- Never use `innerHTML` with page text; use `textContent` or `cloneNode`.
- If a component or the expected markup is missing, return early and leave the stock page as it is.
- Colours come from `--mt-*` variables or `status-N-bg` classes, so dark mode works.
- Local site: `http://localhost/mantisbt/` (Apache serves this folder). Demo logins: `docs/account-dummy-list.md`. The project has no JS test runner, so the tests are snippets run in the browser console.

## Review Focus

- A summary that ends in parentheses, on an unassigned issue ("Save fails (see #1)"): the whole text stays in Summary, and Assigned to is empty. Pinned in Task 2.
- Child issues: they stay under their parent, indented, and an issue listed twice is counted once. Pinned in Task 2.
- A project with no versions or no fixed issues: New view shows Mantis's own "empty" message, not a blank panel. Pinned in Task 1.
- Summary opened from a filtered list or with zero issues: the filter notice stays above the tabs, and the cards show 0, not NaN. Pinned in Task 3.
- Phone width: version buttons wrap, and wide Summary tables scroll inside their card, not the page. Pinned in Tasks 1 and 3.

---

> **History:** Tasks 1 to 3 describe the first version. The user changed the design on 2026-12-23; where they differ, the Design section above is what was built.

### Task 1: Change Log New view

**Files:**
- Modify: `plugins/ModernTheme/files/components/data_table/data_table.js`, `data_table.css` (`plain` option)
- Create: `plugins/ModernTheme/files/version_pages.js`
- Modify: `plugins/ModernTheme/ModernTheme.php` (`resources()`)
- Modify: `plugins/ModernTheme/files/theme.css` (new section at the end)

**Interfaces:**
- Produces: `dataTable( { plain: true } )`: adds class `mt-dt-plain` to `table.element`, which hides `.mt-dt-toolbar` and `.mt-dt-footer`. Column headers still sort. Used by Task 3.
- Produces, inside `version_pages.js`:
  - `parseIssue( li )` returns `{ id, status, category, summary, handler, level, resolved, nodes: { id, status, summary, handler } }`; the first five are strings.
  - `versionCard( box )` returns `{ element, rows }`.
  - `quickView( cards )` returns the "Quick view" card; `cards` are `dashboardCard` options.
- Produces ids: `#mt-version-new`, `#mt-version-old`. Class per version card: `.mt-version-card`.

- [ ] **Step 1: Write the failing check.** Log in as `administrator`, choose All Projects, open `changelog_page.php`, run in the console:

```js
( function() {
	var fresh = document.querySelector( '#mt-version-new' ), old = document.querySelector( '#mt-version-old' );
	console.assert( fresh && !fresh.hidden && old && old.hidden, 'New view open, Old view hidden' );
	var boxes = old.querySelectorAll( '.widget-box[id^="changelog_"]' ), cards = fresh.querySelectorAll( '.mt-version-card' );
	console.assert( boxes.length > 0 && boxes.length === cards.length, 'one card per version' );
	boxes.forEach( function( box, i ) {
		var issues = box.querySelectorAll( 'ul.changelog > li' ).length;
		var rows = cards[i].querySelectorAll( '.mt-dt-table > tbody > tr' ).length;
		console.assert( rows === Math.min( issues, 10 ), 'rows of version ' + i );
		console.assert( cards[i].querySelectorAll( '.mt-card-content__actions a' ).length === 3, 'buttons of version ' + i );
	} );
	console.assert( !fresh.querySelector( '[id^="changelog_"]' ), 'no cloned ids' );
	console.log( 'check finished' );
} )();
```

- [ ] **Step 2: Run it.** Expected: an assertion failure, then a TypeError, because `#mt-version-old` does not exist.

- [ ] **Step 3: Add the `plain` option** to `dataTable`, with one line in the usage comment and one CSS rule.

- [ ] **Step 4: Load the script.** In `resources()`, for `changelog_page.php`, print a deferred `version_pages.js` tag with the `filemtime` version, like the other pages.

- [ ] **Step 5: Implement `parseIssue( li )`** for the line printed by `custom_function_default_changelog_print_issue()`. The rules that are not obvious:
  - `level`: non-breaking spaces at the start of the first text node, divided by 6 (core pads 36 characters of the 6-character string `&#160;`).
  - `status`: title of `:scope > .fa-status-box`. `category`: text of `:scope > .label` without the brackets.
  - `id`: the first `:scope > a[href*="view.php?id="]`.
  - `handler`: only when `li.lastElementChild` matches `a[href*="view_user_page.php"], del`, the text before it ends in `(` and the text after it starts with `)`. Otherwise it is empty.
  - `summary`: every node after `.label`, up to the handler's opening ` (`. `resolved`: `:scope > s` exists.
  - No id link (a site's own `changelog_print_issue`): the whole line becomes `summary` and the rest stays empty.

- [ ] **Step 6: Implement `versionCard( box )` and `quickView( cards )`** following the Design section.
  - Status and Category have `filter: true`; Summary has `wrap: true`; status shows icon and text in a `.mt-dt-icon-text` span.
  - A child issue's summary is indented 18px per `level` and starts with `↳`.
  - Pass `plain: rows.length <= 10`. Otherwise add an Actions menu with one item: `{ label: 'Download shown rows (CSV)', icon: 'fa-download', csv: 'changelog.csv' }`.
  - `quickView` reuses the class `mt-view-issues-cards`, which already has the spacing.

- [ ] **Step 7: Implement `init()`.** Find the first version box, or `p.lead` on an empty page, and take its `.col-md-12`. Move that column's children into `#mt-version-old`, then add Quick view and the tabs. When there are no versions, skip Quick view; New view is a `cardContent` whose body is a `p.mt-tab-empty` with the `p.lead` text. Cards, counting each issue id once:

| Label | Value | Caption | Icon | Status |
|---|---|---|---|---|
| Versions | version boxes | With fixed issues | `fa-tags` | 50 |
| Issues fixed | unique ids | In these versions | `fa-check` | 80 |
| Projects | `.page-header` count, only when over 1 | With a change log | `fa-folder-open` | 30 |
| People | unique handlers, only when over 0 | Assigned to these issues | `fa-users` | 20 |

- [ ] **Step 8: Add the CSS.** 12px between version cards, using `#mt-version-new:not([hidden])` so `hidden` keeps working. Date and description in `--mt-muted`. Card header wraps below 768px.

- [ ] **Step 9: Run the Step 1 check.** Expected: only `check finished`. Then confirm:
  - Old view looks like the stock page, its collapse arrows work, and arrow keys switch tabs.
  - `changelog_page.php?version_id=<id>` shows one card.
  - A project with no fixed issues shows Mantis's message in New view.
  - At 375px wide the page does not scroll sideways: `document.documentElement.scrollWidth <= innerWidth`.
  - Dark mode is readable and the console has no errors.

- [ ] **Step 10: Commit**

```bash
git add plugins/ModernTheme docs/superpowers/plans/2026-12-23-changelog-roadmap-summary-redesign.md
git commit -m "Change Log: new and old view in tabs, one card per version"
```

---

### Task 2: Roadmap New view

**Files:**
- Modify: `plugins/ModernTheme/files/version_pages.js`, `plugins/ModernTheme/files/theme.css`
- Modify: `plugins/ModernTheme/ModernTheme.php` (load `version_pages.js` on `roadmap_page.php` too)

**Interfaces:**
- Consumes: `parseIssue`, `versionCard`, `quickView` and the ids from Task 1.

- [ ] **Step 1: Prepare demo issues** through the UI, in Customer Portal with target version 1.2:
  - A: "Roadmap parent", assigned to a developer.
  - B: "Roadmap child", resolved as fixed, linked as a child of A.
  - C: "Save fails (see #1)", unassigned.

- [ ] **Step 2: Write the failing check.** With All Projects selected, open `roadmap_page.php`. If version 1.2 has over 10 issues, set its Rows per page to 50. Then run:

```js
( function() {
	var fresh = document.querySelector( '#mt-version-new' ), old = document.querySelector( '#mt-version-old' );
	console.assert( fresh && !fresh.hidden && old && old.hidden, 'New view open, Old view hidden' );
	var boxes = old.querySelectorAll( '.widget-box[id^="roadmap_"]' ), ids = {}, done = {};
	old.querySelectorAll( 'ul.roadmap > li' ).forEach( function( li ) {
		var id = li.querySelector( 'a' ).textContent;
		ids[id] = 1;
		if( li.querySelector( ':scope > s' ) ) { done[id] = 1; }
	} );
	var total = Object.keys( ids ).length, resolved = Object.keys( done ).length;
	var values = [].map.call( document.querySelectorAll( '.mt-view-issues-cards .mt-dash-card__value' ), function( n ) { return +n.textContent; } );
	console.assert( values.join() === [ boxes.length, total, resolved, total - resolved ].join(), 'cards: ' + values );
	fresh.querySelectorAll( '.mt-version-card' ).forEach( function( card, i ) {
		var bar = card.querySelector( '.progress[role="progressbar"]' );
		console.assert( bar && bar.dataset.percent === boxes[i].querySelector( '.progress' ).dataset.percent, 'progress of version ' + i );
	} );
	var rows = [].slice.call( fresh.querySelectorAll( '.mt-dt-table > tbody > tr' ) );
	function row( text ) { return rows.filter( function( tr ) { return tr.textContent.indexOf( text ) >= 0; } )[0]; }
	console.assert( row( 'Save fails' ).cells[3].textContent.trim() === 'Save fails (see #1)', 'whole summary kept' );
	console.assert( row( 'Save fails' ).cells[4].textContent.trim() === '', 'nobody assigned' );
	console.assert( row( 'Roadmap child' ).cells[3].textContent.trim().indexOf( '↳' ) === 0, 'child marked' );
	console.assert( rows.indexOf( row( 'Roadmap child' ) ) > rows.indexOf( row( 'Roadmap parent' ) ), 'child below parent' );
	console.log( 'check finished' );
} )();
```

- [ ] **Step 3: Run it.** Expected: an assertion failure, then a TypeError on `old`.

- [ ] **Step 4: Load the script and add the roadmap parts.** `versionCard` clones the stock `.progress`, sets `role="progressbar"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-label`, and shows the text from the title of `.widget-header > .widget-toolbar[title]` beside it. The CSV file is `roadmap.csv`. Quick view on this page:

| Label | Value | Caption | Icon | Status |
|---|---|---|---|---|
| Versions | version boxes | Not yet released | `fa-road` | 50 |
| Issues planned | unique ids | In these versions | `fa-list` | 30 |
| Resolved | unique `resolved` ids | Done so far | `fa-check` | 80 |
| Remaining | planned minus resolved | Still to do | `fa-folder-open` | 10 |

- [ ] **Step 5: Run the check again.** Expected: only `check finished`. Rerun Task 1's check on the Change Log: it still passes. Look at 375px wide and in dark mode.

- [ ] **Step 6: Commit**

```bash
git add plugins/ModernTheme
git commit -m "Roadmap: new and old view in tabs, with progress per version"
```

---

### Task 3: Summary New view

**Files:**
- Create: `plugins/ModernTheme/files/summary_layout.js`
- Modify: `plugins/ModernTheme/ModernTheme.php` (load it on `summary_page.php`)
- Modify: `plugins/ModernTheme/files/theme.css`

**Interfaces:**
- Consumes: `dataTable( { plain } )` from Task 1; `cardPicker` from `dashboard_card.js`.
- Produces ids: `#mt-summary-new`, `#mt-summary-old`, and inner panels `#mt-summary-overview`, `#mt-summary-activity`, `#mt-summary-people`. Class per table card: `.mt-summary-card`.

- [ ] **Step 1: Write the failing check.** Log in as `manager`, run `localStorage.removeItem( 'mt-summary-cards' )` so the default cards show, open `summary_page.php` and run:

```js
( function() {
	var fresh = document.querySelector( '#mt-summary-new' ), old = document.querySelector( '#mt-summary-old' );
	console.assert( fresh && !fresh.hidden && old && old.hidden, 'New view open, Old view hidden' );
	var stock = old.querySelectorAll( 'table' );
	console.assert( stock.length === 15, 'stock tables: ' + stock.length );
	console.assert( [ 'overview', 'activity', 'people' ].map( function( n ) {
		return document.querySelectorAll( '#mt-summary-' + n + ' .mt-summary-card' ).length;
	} ).join() === '6,4,5', 'cards per tab' );
	// Severity adds up to the same totals as status, so it checks the cards independently
	function sum( cell ) {
		return [].reduce.call( stock[2].tBodies[0] ? stock[2].tBodies[0].rows : [], function( n, tr ) { return n + ( parseInt( tr.cells[cell].textContent, 10 ) || 0 ); }, 0 );
	}
	var values = [].map.call( document.querySelectorAll( '.mt-view-issues-cards .mt-dash-card__value' ), function( n ) { return n.textContent; } );
	console.assert( values.slice( 0, 3 ).join() === [ sum( 4 ), sum( 1 ), sum( 2 ) ].join(), 'cards: ' + values );
	console.log( 'check finished' );
} )();
```

- [ ] **Step 2: Run it.** Expected: an assertion failure, then a TypeError on `old`.

- [ ] **Step 3: Load `summary_layout.js`** on `summary_page.php`, like the others.

- [ ] **Step 4: Implement `tableCard( table )`**, returning a `cardContent` for any of the 15 tables.
  - Title: text of the first header cell.
  - Columns: as many as the first body row has cells, or the header if there are no rows. Labels come from the header; a column without one gets `''` and `sortable: false`.
  - Every column after the first has `align: 'end'`. The first has `wrap: true`.
  - Cells clone the stock cell's child nodes into a span, which also gets `red` or `green` if the stock cell has it (By Date's balance). By Date's last column has `sortable: false`: the table's sort ignores minus signs.
  - `plain: rows.length <= 10`. Tables with over 8 columns get class `mt-summary-card--wide`.

- [ ] **Step 5: Implement `init()`.** Stock column: `.col-md-12` around `.widget-main.no-padding`. Return early unless it holds exactly 15 tables. Move its children into `#mt-summary-old`; build the inner tabs from the Design table, then the outer tabs. The Summary menu, the graph links and the filter notice stay above, where they are.

- [ ] **Step 6: Add Quick view with `cardPicker`** (`storageKey: 'mt-summary-cards'`, defaults `total, open, resolved, average`), in a card with class `mt-view-issues-cards`. The first four values are column sums of the status table, counting `-` as 0. The last three come from the time stats table, whose rows are: 0 the issue, 1 longest, 2 average, 3 total.

| Id | Label | Caption | Icon | Status |
|---|---|---|---|---|
| total | Issues | In this summary | `fa-list` | 0 |
| open | Open | Not yet resolved | `fa-folder-open` | 30 |
| resolved | Resolved | Not yet closed | `fa-check` | 80 |
| closed | Closed | Finished | `fa-lock` | 90 |
| average | Average days | To resolve an issue | `fa-clock-o` | 40 |
| longest | Longest days | Slowest issue to resolve | `fa-hourglass-half` | 10 |
| time | Total days | All resolved issues | `fa-calendar` | 20 |

- [ ] **Step 7: Add the CSS.** Each inner panel is a grid with a 12px gap, `minmax(0, 1fr)` twice from 992px and once below, using `:not([hidden])`. `--wide` cards span the full row. Cards align to the top, so a short one does not stretch.

- [ ] **Step 8: Run the check.** Expected: only `check finished`. Then confirm:
  - Number links open the filtered issue list, and the two "by resolution" tables scroll inside their cards.
  - From View Issues, filter to a few issues and choose Actions → Summary: the filter notice shows above the tabs and the cards count only those issues.
  - Do the same with a filter that matches nothing: the cards show 0 and empty tables say "No rows."
  - A MantisGraph page from the Summary menu is unchanged.
  - Customize cards survives a reload; Old view matches the stock page; 375px wide does not scroll sideways; dark mode is readable; the console has no errors.

- [ ] **Step 9: Commit**

```bash
git add plugins/ModernTheme
git commit -m "Summary: new and old view in tabs, tables grouped in cards"
```
