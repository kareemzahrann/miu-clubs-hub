# MIU Clubs Hub

A centralized clubs platform for Misr International University students: discover clubs, follow their posts, apply when recruitment opens, book interview times, and register for events. Includes Club Manager and Administrator dashboards.

**Stack:** PHP 8 REST API + MySQL/MariaDB database (backend), React 18 + TypeScript + Vite + Tailwind CSS (frontend, HTML5/CSS3/JavaScript).

> The clubs, people and events are fictional sample data for a software engineering project. They are not claims about official MIU organizations.

## Run it (XAMPP)

Requirements: [XAMPP](https://www.apachefriends.org/) (PHP 8.1+ with `pdo_mysql`, MySQL/MariaDB) and Node.js 18+.

1. Start **MySQL** from the XAMPP Control Panel.
2. Create the database and load the demo data (from this folder):
   ```bash
   C:\xampp\mysql\bin\mysql.exe -u root < backend/database/schema.sql
   C:\xampp\php\php.exe backend/database/seed.php
   ```
   (or import `schema.sql` in phpMyAdmin, then run the seed command).
3. Build the frontend and start the PHP server:
   ```bash
   npm install
   npm run build
   C:\xampp\php\php.exe -S localhost:8000 backend/server.php
   ```
4. Open http://localhost:8000

**Development with hot reload:** keep the PHP server running (step 3) and run `npm run dev`, then open http://localhost:5173. Vite forwards `/api` to PHP.

**Apache instead of the PHP server:** copy the project folder into `C:\xampp\htdocs\`, run `npm run build`, and open `http://localhost/<folder>/dist/`. `dist/api/` (copied from `public/api/`) forwards to the backend; `backend/.htaccess` blocks direct access to the backend folder.

**Database settings** default to XAMPP's (`root`, no password, database `miu_clubs_hub`). Change them with environment variables (`MIU_DB_HOST`, `MIU_DB_USER`, `MIU_DB_PASS`, `MIU_DB_NAME`, ...) or a `backend/config.local.php` that returns an array of overrides (see `backend/config.php`).

### Tests

`npm run test:api` runs 34 end-to-end API tests (security, accounts, posts, recruitment, events, administration) against the running server. **It resets the demo data first.**

## Demo accounts

Use the buttons on the login page, or log in manually. Password for all: `Demo@1234`

| Role | Email | Lands on |
|---|---|---|
| Student | laila2404517@miuegypt.edu.eg | Home feed |
| Club Manager (ACPC Club MIU) | acpc@miuegypt.edu.eg | Club Dashboard |
| Other club managers | utopia@, theatre@, warsha@, tuners@miuegypt.edu.eg | Club Dashboard |
| Administrator (Student Activities Office) | student.activities@miuegypt.edu.eg | Admin Dashboard |

Switch accounts any time from the account menu (your avatar, top right). The administrator's menu also has **Reset demo data**, which reloads the sample clubs, posts, events and applications (demo mode only). Accounts people signed up with, and clubs the administrator added, are kept. Until real e-mail is set up (see below), account e-mails go to the **demo inbox** (`#/inbox`). Once it is on, the demo inbox only shows the built-in demo accounts; everyone else gets their e-mails in their real inbox.

## A 3-minute walkthrough

1. **Student** (Laila): like, comment on and save posts on the Home feed.
2. **Explore** → filter by category or “Recruitment open” → open a club → **Apply**. Try submitting empty to see validation, or save a draft.
3. **My Applications**: ACPC shows a booked interview with a countdown; El-Warsha invited you, so pick a free interview time.
4. **Events**: register; the Tuners concert is full, so join the waiting list instead. See it under **My Events**.
5. Switch to **Club Manager** (ACPC) → Applications → review an applicant → invite to interview, record a score and decision. Publish a post (upload photos from your computer), create an event, take attendance. **Club Events** lists only your own club's events.
6. Switch to **Administrator** → approve or deactivate clubs, **Add club** (logo, description, quiz interests and a login for the club's manager), **Edit** any club, add a manager to a club that has none, suspend or reactivate students, see the activity log and reports.
7. Register a new student with a student e-mail such as `kareem2401469@miuegypt.edu.eg`, then open the **demo inbox** to activate the account.

**Who can do what.** Only students take the club quiz, apply, join clubs and register for events. Club managers publish posts for their own club, edit its profile (logo, description, quiz matching), and manage its events and applications. The administrator adds, edits and approves clubs, creates club-manager logins and manages accounts, but does not publish posts. These limits are checked on the server, not only hidden in the interface.

**Members and files.** A club's member count is its real number of student members. Files attached to an application (PDF, Word, image, audio or short video, up to 5 MB) are stored on the server in `backend/storage/attachments/` and can only be downloaded by the applicant, that club's manager and the administrator.

**Club quiz.** Answers give points to interests (organizing, performing, art, coding, music, community, sports), and each club scores the interests it lists. Only approved clubs take part, so a club the administrator adds joins the quiz automatically through the **Club Quiz matching** section of the Add club form. A tie shows every tied club.

**Student e-mails** must be your name followed by your 7-digit student ID: `nameYYNNNNN@miuegypt.edu.eg`, where `YY` is the year you joined (from 15 up to the current year). The student ID is taken from the e-mail (`kareem2401469` → `2401469`), so it isn't typed separately. Club manager and administrator accounts keep their own addresses.

## Real e-mail

By default e-mails only go to the demo inbox. To send them to the real address (activation and password-reset links, and notification copies for students who keep “Send me e-mails too” on):

**Easiest (Windows):** run `scripts/Start MIU Clubs Hub.bat` (place it next to the project folder). The first time, it asks for the site's Gmail address and App Password, sends a test e-mail, and saves them. Or run `php backend/tools/setup-mail.php` yourself (`--change` to switch accounts, `--status` to check).

**By hand:**

1. Copy `backend/config.local.example.php` to `backend/config.local.php`. In this team's private repo the file is committed on purpose, so every teammate's copy sends real e-mail; if the repo is ever made public, delete it from the repo and cancel the App Password first.
2. Fill in your mail account. **Gmail:** turn on 2-Step Verification, create an App Password at <https://myaccount.google.com/apppasswords>, and paste its 16 characters as `password` (your normal password won't work). **Outlook / Office 365:** host `smtp.office365.com`, port `587`, secure `tls`.
3. Restart Apache in XAMPP. Make sure `extension=openssl` is on in `php.ini` (it is by default).
4. Sign up with a real address you can open. Every send, skip or failure is written to `backend/storage/mail.log`, with the reason if it failed.

Notes:
- The built-in demo accounts and the test students (`tester…@`) **never** get real e-mail: their addresses are made up but look like real MIU addresses. Their copies stay in the demo inbox.
- Links in e-mails use the address the site was opened at (e.g. `http://localhost/miu-clubs-hub/#/activate/…`). A link to `localhost` only works on the same computer; on a real server set `app_url` in `config.local.php`.
- Mail from a personal Gmail to a university address may land in Spam or Junk; the site tells students to check there.

## Project structure

The PHP backend follows MVC; see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the layers and the design patterns.

```
backend/                PHP + MySQL (MVC)
  api/index.php         Entry point: hands every request to the Router (front controller)
  bootstrap.php         Loads helpers and the class autoloader
  src/Core/             Router (list of actions), Response, Database (singleton), Validator, Schema
  src/Controllers/      One controller per module: Auth, Club, Post, Comment, Event, EventRegistration,
                        Application, Interview, Quiz, Upload, Notification, Admin, Profile, Membership
  src/Models/           Repositories for users, clubs, events, applications, posts, comments, activity log
  src/Views/            StatePresenter: the JSON each user may see
  src/Services/         Quiz scoring, recruitment workflow, notifications, mail (SMTP), uploads, reminders
  src/Security/         Sessions and role checks, password rules, student e-mail format
  database/schema.sql   23 tables with foreign keys (users, clubs, events, applications, ...)
  database/seed.php     Loads seed.json (exported from src/data by `npm run seed:export`)
  server.php            Router for `php -S` (serves dist/ and the API)
  config.php            Settings (database, timezone, demo mode, mail); overrides go in config.local.php
  storage/uploads/      Uploaded post photos and club logos (not in git), served by GET /api/media?f=...
public/api/             Apache entry point, copied to dist/api/ on build
src/                    React app
  store/AppStore.tsx    Calls the API; every action returns { ok, error } from the server
  lib/api.ts            fetch wrapper (session cookie, CSRF header)
  components/ pages/    UI
tests/unit/              Unit tests: php/run.php (PHP classes) and ts/tests.ts (TypeScript functions)
tests/api.test.mjs      API (integration) tests against the running server
docs/                   ARCHITECTURE.md (MVC, design patterns) and TESTING.md (test cases and traceability)
```

## Tests

- `npm run test:unit` — 41 unit tests (PHP and TypeScript), no database needed. On Windows, if `php` isn't on the PATH, run it as `set PHP=C:\xampp\php\php.exe && npm run test:unit`.
- `npm run test:api` — API tests; start the site first (`npm run api` or the start file).
- Both write their results to `tests/results/`, and `docs/TESTING.md` (test cases, results and the traceability to the SRS requirements) is regenerated from them.

## Security

- Passwords hashed with `password_hash()` (bcrypt); hashes and tokens are never sent to the browser.
- PHP sessions in an HttpOnly, SameSite=Lax cookie; session id regenerated on login; "Remember me" keeps it 30 days.
- Every permission is checked on the server (`backend/src/Security/Auth.php`): students, club managers (only their own club) and the administrator.
- All SQL uses prepared statements (PDO). All input is validated and length-limited on the server.
- CSRF protection: every POST needs the `X-Requested-With: MIUClubsHub` header, which other sites cannot send.
- Failed logins are limited (5 per address per 15 minutes); account activation and expiring password-reset links.
- Uploaded pictures are checked by their contents (JPG, PNG, WebP or GIF only, up to 4 MB; no SVG), saved under random names and served with `nosniff`.
- Row locks stop over-booking an event or double-booking an interview time.
- Users only receive data they may see (own notifications, drafts and applications; managers see their club's applications).
- Visitors and students see other students' public profile only: e-mail addresses, student IDs and event attendee lists go just to the administrator and the manager of the club involved.
- E-mail limits (when real e-mail is on): at most 3 account e-mails per address per hour and 10 sign-up, resend or reset requests per network per hour.
- For a real deployment set `MIU_DEMO_MODE=false` (disables demo logins, reset and the demo inbox), use HTTPS, a database user with a password, and set the university mail server in `backend/config.local.php`.

## Routing

The app uses `HashRouter` so deep links work on any static host and from a single HTML file. If you deploy behind a server that rewrites unknown paths to `index.html`, you can switch to `BrowserRouter` in `src/App.tsx`.
