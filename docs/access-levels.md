# MantisBT access levels: which pages each role can open

Based on the default settings in `config_defaults_inc.php` and the access
check at the top of each page file. Each level also gets every page of the
levels above it in this list (Viewer is the lowest level, Administrator the highest).

Access levels: Viewer (10), Reporter (25), Updater (40), Developer (55),
Manager (70), Administrator (90).

## Test accounts (local demo data only)

Created by `scripts/seed_demo_data.php`. For each one, the username and
password are both the access level name. Each is also a member of the
private "Internal Tools" project at the same level.

| Access level | Username / password |
|---|---|
| Viewer (10) | `viewer` |
| Reporter (25) | `reporter` |
| Updater (40) | `updater` |
| Developer (55) | `developer` |
| Manager (70) | `manager` |
| Administrator (90) | `administrator` (the installer's account; its password is unchanged) |

Never create these accounts on a real installation.

---

## No login needed (anyone)

| Page | File |
|---|---|
| Login (username step) | `login_page.php` |
| Login (password step) | `login_password_page.php` |
| Lost password / reset | `lost_pwd_page.php` |
| Signup for a new account (on by default, `$g_allow_signup`) | `signup_page.php` |
| Logout | `logout_page.php` |

## 1. Viewer (10): read only

| Page | File |
|---|---|
| My View (dashboard and timeline) | `my_view_page.php` |
| View Issues (list) | `view_all_bug_page.php` |
| Issue details | `view.php` |
| Change Log | `changelog_page.php` |
| Roadmap | `roadmap_page.php` |
| Choose project | `login_select_proj_page.php` |
| View a user's profile | `view_user_page.php` |
| View a tag | `tag_view_page.php` |
| My Account | `account_page.php` |
| Preferences | `account_prefs_page.php` |
| Manage Columns (my own) | `account_manage_columns_page.php` |
| API Tokens | `api_tokens_page.php` |
| Project Documents (if turned on) | `proj_doc_page.php` |

## 2. Reporter (25): default for new signups

| Page | File |
|---|---|
| Report Issue | `bug_report_page.php` |
| Saved filters (use and save) | `manage_filter_page.php`, `query_store_page.php` |
| Profiles (my platforms and OS) | `account_prof_menu_page.php`, `account_prof_edit_page.php` |
| Edit my own notes | `bugnote_edit_page.php` |

## 3. Updater (40)

| Page | File |
|---|---|
| Edit Issue | `bug_update_page.php` |
| Print Reports / Word export | `print_all_bug_page.php`, `print_all_bug_page_word.php` |

## 4. Developer (55)

| Page | File |
|---|---|
| Change Status (resolve, close) | `bug_change_status_page.php` |
| Send Reminder | `bug_reminder_page.php` |
| Issue revision history | `bug_revision_view_page.php` |
| Edit anyone's notes | `bugnote_edit_page.php` |
| Manage Tags | `manage_tags_page.php`, `tag_update_page.php` |
| Create a permalink | `permalink_page.php` |

## 5. Manager (70)

| Page | File |
|---|---|
| Summary | `summary_page.php` |
| Manage (overview) | `manage_overview_page.php` |
| Manage Projects (list, edit, categories, versions, project users) | `manage_proj_page.php`, `manage_proj_edit_page.php`, `manage_proj_cat_edit_page.php`, `manage_proj_ver_edit_page.php` |
| Configuration: Permissions report, Workflow thresholds, Workflow transitions, Workflow graph, E-mail notifications, Columns | `adm_permissions_report.php`, `manage_config_*.php` |
| Global Profiles | `manage_prof_menu_page.php` |
| Upload project documents | `proj_doc_add_page.php`, `proj_doc_edit_page.php` |
| News (off by default) | `news_menu_page.php`, `news_edit_page.php` |
| Time-tracking billing (off by default) | `billing_page.php` |

## 6. Administrator (90): everything

| Page | File |
|---|---|
| Create Project | `manage_proj_create_page.php` |
| Manage Users (list, edit, and "Invite Users" in the top bar) | `manage_user_page.php`, `manage_user_edit_page.php`, `manage_user_create_page.php` |
| Custom Fields | `manage_custom_field_page.php`, `manage_custom_field_edit_page.php` |
| Plugins | `manage_plugin_page.php` |
| Configuration Report (all settings) | `adm_config_page.php` |
| Install / upgrade tools | `admin/` folder |

---

## Notes

- **Same page, different buttons.** Most pages are open to everyone, but what's
  on them changes with the access level. For example, Viewers see the issue page
  with no Edit, Assign or Delete buttons.
- **Configuration pages:** Managers can open them, but changing a setting may
  still need Administrator.
- **Per project:** one person can be a Developer in Project A and a Viewer in
  Project B (Manage → Projects → project → Users), so their pages change when
  they switch projects.
- **Off by default:** News (`$g_news_enabled`), time tracking
  (`$g_time_tracking_enabled`) and sponsorship (`$g_enable_sponsorship`).
- **You can change any of this:** each rule is one setting, for example
  `$g_view_summary_threshold = MANAGER`. Override it in `config/config_inc.php` or
  in Manage → Configuration. The live values for an install are shown at
  `adm_permissions_report.php`.
- This list comes from reading the code, not from logging in as each level.
  To confirm it, create a test user at each level under Manage → Users.
