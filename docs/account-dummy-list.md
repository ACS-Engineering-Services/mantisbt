# Dummy account list (local demo data)

Every login that exists in the local demo database at http://localhost:8080.
They are created by `scripts/seed_demo_data.php`, except `administrator`,
which the installer created.

These are test accounts for local development only. Never create them on a
real installation.

## Role accounts: one per access level

The password is the same as the username.

| Username | Password | Access level | Private project "Internal Tools" | Use it to |
|---|---|---|---|---|
| `viewer` | `viewer` | Viewer (10) | Viewer | Check the read-only experience |
| `reporter` | `reporter` | Reporter (25) | Reporter | Report issues, add notes |
| `updater` | `updater` | Updater (40) | Updater | Edit issues |
| `developer` | `developer` | Developer (55) | Developer | Assign, change status, manage tags |
| `manager` | `manager` | Manager (70) | Manager | Summary, Manage menu, configuration |
| `administrator` | `root` | Administrator (90) | (sees everything) | Users, projects, plugins, custom fields |

## Named demo users: make the data look real

They report, comment on and handle the demo issues. All of them share one
password: `demo1234` (the `DEMO_PASSWORD` constant in the seed script).

| Username | Real name | Access level | Private project "Internal Tools" | In the demo data |
|---|---|---|---|---|
| `amira` | Amira Hassan | Viewer (10) | No access | No activity |
| `ben` | Ben Carter | Reporter (25) | No access | Reported 7 issues |
| `chloe` | Chloe Tan | Reporter (25) | No access | Reported 4 issues |
| `daniel` | Daniel Ortiz | Updater (40) | Reporter | Reported 6 issues |
| `farah` | Farah Aziz | Developer (55) | Developer | Reported 11, handles 9 |
| `george` | George Lim | Developer (55) | Developer | Reported 7, handles 7 |
| `hana` | Hana Sato | Developer (55) | No access | Handles 10 |
| `ivan` | Ivan Petrov | Manager (70) | Manager | Reported 5 issues |

The issue counts were taken right after seeding and change as you use the
system. Notes and monitors are spread across all named users.

## Notes

- **Emails** are `<username>@demo.test`. `.test` is a reserved domain, so
  no mail is ever delivered, and the seed turns off notification emails
  while it runs.
- **Private project:** "Internal Tools" is private. Users marked "No access"
  above can't see it or its issues. That is useful for testing private
  projects.
- **Public projects** ("Customer Portal", "Mobile App", "Theme Test") are
  visible to every account at its global access level.
- **To reset a password**, log in as `administrator` and go to Manage → Users
  → (user) → Reset Password, or change it in the user's My Account page.
- See [access-levels.md](access-levels.md) for which pages each access level
  can open.
