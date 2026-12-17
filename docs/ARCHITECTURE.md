# Architecture and design patterns — MIU Clubs Hub (SAMS)

SAMS is a web application with a **PHP 8 + MySQL** server (SO-02) and a **React + TypeScript** browser app.
All rules, permissions, validation, calculations (such as the quiz match) and data live on the PHP server;
the browser shows pages, checks forms before sending them, and calls the server's REST API (`/api/<action>`).

## Layers (MVC)

```
Browser (React)                         PHP server (backend/)                                  MySQL
─────────────────                       ──────────────────────────────────────────────────    ───────
pages & components  ── POST /api/x ──►  api/index.php ─► Router (front controller)
  (src/pages,          GET  /api/state     │  checks method, CSRF header, known action
   src/components)                         ▼
AppStore (facade) ◄── JSON ───────────  Controller  ─► Services (rules) ─► Models (repositories) ─► tables
                                           │                                                   (23 tables,
                                           ▼                                                    schema.sql)
                                        Response + StatePresenter (view: the JSON this user may see)
```

| Folder | Role in MVC | Contents |
|---|---|---|
| `backend/src/Models/` | **Model** | Repositories that read and write the tables: `UserRepository`, `ClubRepository`, `EventRepository`, `ApplicationRepository`, `PostRepository`, `CommentRepository`, `ActivityLog` |
| `backend/src/Views/` | **View** | `StatePresenter`: turns rows into the JSON objects the React app shows, filtered per user (NFR-10, NFR-12). The React pages render that JSON. |
| `backend/src/Controllers/` | **Controller** | One controller per module; each public method is one API action (see `Router::ROUTES`) |
| `backend/src/Services/` | Business rules shared by controllers | `QuizService`, `ApplicationWorkflow`, `Notifier`, `Mail/*`, `ImageStore`, `AttachmentStore`, `ReminderService` |
| `backend/src/Security/` | Access rules | `Auth` (sessions and role guards), `PasswordPolicy`, `StudentEmail` |
| `backend/src/Core/` | Infrastructure | `Router`, `Response`, `Database`, `Validator`, `Schema`, `ApiError`, `helpers.php` |

## SRS modules and where they are in the code (NFR-17)

| SRS module | Controllers | Models / services |
|---|---|---|
| Accounts and roles (SR-01 to SR-03) | `AuthController`, `ProfileController`, `AdminController` | `UserRepository`, `Auth`, `PasswordPolicy`, `StudentEmail` |
| Clubs (SR-25, NFR-18) | `ClubController`, `MembershipController`, `UploadController` | `ClubRepository`, `ImageStore` |
| Notifications (SR-04) | `NotificationController` | `Notifier`, `Mailer`, `ReminderService` |
| Events — IN-03 (SR-05 to SR-10) | `EventController`, `EventRegistrationController` | `EventRepository` |
| Recruitments — IN-04 (SR-11, SR-14) | `ApplicationController` | `ApplicationRepository`, `ApplicationWorkflow` |
| Application forms — IN-05 (SR-12, SR-13) | `ApplicationController`, `UploadController` | `ApplicationWorkflow`, `AttachmentStore` |
| Interviews — IN-06 (SR-15, SR-16) | `InterviewController` | `ApplicationWorkflow`, `ApplicationRepository` |
| Club quiz (SR-17 to SR-22) | `QuizController` | `QuizService`, `ClubRepository` |
| Reports (SR-23, SR-24) | — (calculated from the data the admin receives) | `src/lib/reports.ts` |
| Posts and comments | `PostController`, `CommentController` | `PostRepository`, `CommentRepository` |

## 2. Design patterns

Only patterns that are actually in the code are listed.

| Pattern | Where it is used | Problem addressed | Justification |
|---|---|---|---|
| **MVC** | Models: `backend/src/Models/*`; View: `StatePresenter` + React pages; Controllers: `backend/src/Controllers/*` | Data access, business rules and output mixed in one place are hard to change and test. | Each SRS module has its own controller; SQL is in repositories; what a user may see is decided in one presenter. A change to one module does not affect the others (NFR-17). |
| **Front Controller** | `Router::handle()` (entry: `backend/api/index.php`), list of actions in `Router::ROUTES` | Every request needs the same steps: method check, CSRF header, known action, session, error handling and the JSON answer. | One entry point applies these checks once for all 54 POST actions; an action that is not listed cannot be called. Controllers only contain the module's logic. |
| **Singleton** | `Database::connection()` (private constructor, one stored `PDO`) | Opening a new database connection in every function wastes time and breaks transactions. | The whole request shares one connection, so `tx()` transactions cover every query of an action (NFR-16: no double booking). |
| **Repository** | `UserRepository`, `ClubRepository`, `EventRepository`, `ApplicationRepository`, `PostRepository`, `CommentRepository`, `ActivityLog` | Controllers repeating the same SQL lookups ("find the club or say it no longer exists"). | One place per entity to find, create and update rows, with the same error messages everywhere (NFR-09). |
| **Strategy** | `MailTransport` interface, `SmtpTransport` implementation, used by `Mailer` | How e-mail leaves the server can change (Gmail SMTP today, an e-mail API later, a fake one in tests). | `Mailer` only knows the interface; adding another transport needs no change to the code that sends account e-mails (NFR-04). |
| **Facade** | Server: `Notifier::notify()` / `sendEmail()`. Browser: `AppStore` (`src/store/AppStore.tsx`) | Sending a notification touches the notifications table, the outbox, the mail queue and SMTP; a page calling the API needs headers, errors and refreshed data. | Controllers call one method to notify; pages call one store action (`registerEvent`, `createClub`, ...) and get the refreshed data back. |
| **Presenter / Data Transfer Object** | `StatePresenter::build()` and its `user()`, `club()`, `application()` builders | Database rows contain private data (password hashes, other students' e-mails, attendee lists) and use database names. | Each viewer receives objects shaped for the app and stripped of what their role may not see (NFR-10, NFR-12). |
| **Observer** | React Context in `AppStore` (`AppStoreProvider`, `useStore()`) | Many components show the same data (badges, lists, counts) and must update together after an action. | Components subscribe to the store; when an action returns new data, every subscribed component re-renders. |

## Security in the design

- Role checks are on the server in every controller (`Auth::requireUser`, `requireStudent`, `requireClubManager`, `requireAdmin`), not only in the menu (NFR-10, SR-02, SR-03).
- Passwords are hashed with bcrypt; sessions are server-side; login is locked after repeated failures.
- Every POST needs the `X-Requested-With: MIUClubsHub` header (CSRF protection).
- Uploaded files are checked by their contents and served with `nosniff`; application files can only be downloaded by the applicant, that club's manager and the administrator (NFR-12).
- Every important change is written to the activity log (NFR-13).
