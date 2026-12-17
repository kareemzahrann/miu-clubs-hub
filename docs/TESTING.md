# Testing document — MIU Clubs Hub (SAMS)

Generated from the latest test runs by `scripts/test-report.mjs`. Do not edit by hand: run the tests again.

- **Unit tests:** 41 of 41 passed (23 PHP, 18 TypeScript).
- **API (integration) tests:** 59 of 59 passed (run 2026-12-17 19:27 UTC).

## How to run

| What | Command | Needs |
|---|---|---|
| Unit tests (PHP + TypeScript) and this report | `npm run test:unit` | PHP and Node.js (no database) |
| API tests | `npm run test:api` | the site running at http://localhost:8000 with MySQL |

Unit tests check one class or function on its own (`tests/unit/php/run.php`, `tests/unit/ts/tests.ts`). API tests send real requests to the running server and check the whole path: validation, permissions, database and the answer (`tests/api.test.mjs`).

## 6.1 Unit test cases

| Test ID | Class / function | Scenario | Input / setup | Expected result | Actual result / status |
|---|---|---|---|---|---|
| UT-01 | `StudentEmail::parse` (PHP) | Reads name, entry year and student ID from a student e-mail | kareem2401469@miuegypt.edu.eg | name kareem, year 24, ID 2401469 | {"name":"kareem","year":24,"studentId":"2401469"} — **Pass** |
| UT-02 | `StudentEmail::parse` (PHP) | Rejects addresses that are not in the student format | kareem@miuegypt.edu.eg, kareem2401469@gmail.com, kareem240146@miuegypt.edu.eg | null for each | [null,null,null] — **Pass** |
| UT-03 | `StudentEmail::error` (PHP) | Accepts a valid student e-mail | laila2404517@miuegypt.edu.eg | no error (null) | null — **Pass** |
| UT-04 | `StudentEmail::error` (PHP) | Explains an entry year that is too old or in the future | omar1400001@…, omar9900001@… | message about the year, for both | both explain the year — **Pass** |
| UT-05 | `PasswordPolicy::check` (PHP) | Accepts a strong password | Strong@Pass1 | accepted (no error) | accepted — **Pass** |
| UT-06 | `PasswordPolicy::check` (PHP) | Refuses a short password | Ab1 | error “at least 8 characters” | Refused: “Use at least 8 characters for the password.” — **Pass** |
| UT-07 | `PasswordPolicy::check` (PHP) | Refuses a password with letters only | onlyletters | error “letters and at least one number or symbol” | Refused: “The password needs letters and at least one number or symbol.” — **Pass** |
| UT-08 | `Validator::string` (PHP) | Trims the value and refuses an empty required field with a clear message | ['title' => '   '], label Title | error “Title is required.” | Refused: “Title is required.” — **Pass** |
| UT-09 | `Validator::string` (PHP) | Refuses a value longer than the limit | 101 characters, limit 100 | error “… can be up to 100 characters.” | Refused: “Text can be up to 100 characters.” — **Pass** |
| UT-10 | `Validator::oneOf` (PHP) | Only accepts a value from the allowed list | 'Workshop' / 'Party' in [Workshop, Talk] | 'Workshop' returned; 'Party' refused | "Workshop" / Refused: “Invalid event type.” — **Pass** |
| UT-11 | `Validator::isUrl` (PHP) | Accepts web links only | https://miuegypt.edu.eg, javascript:alert(1), ftp://x | true, false, false | [true,false,false] — **Pass** |
| UT-12 | `QuizService::QUESTIONS` (PHP) | The quiz has at most 12 questions and every option points to a known interest | 8 questions | ≤ 12 questions; all tags in QuizService::TAGS | 8 questions, all tags known — **Pass** |
| UT-13 | `QuizService::score` (PHP) | Answers that lean to coding make the coding clubs win, tied, in list order | coding answers; clubs theatre, acpc, robotics (coding), empty | top = ['acpc', 'robotics'] | ["acpc","robotics"] — **Pass** |
| UT-14 | `QuizService::score` (PHP) | A club without quiz categories scores 0 and is never recommended | same answers; club “empty” has no tags | score 0, not in top | 0 — **Pass** |
| UT-15 | `QuizService::score` (PHP) | No club is recommended when no club gets any points | all answers give points only to sports/volunteering; no such club | top = [] (page shows a message and the club list) | [] — **Pass** |
| UT-16 | `QuizService::maxPoints` (PHP) | The best possible score equals the score of the best answers for that interest | tags ['coding'] | maxPoints = score of all-coding answers | 15 — **Pass** |
| UT-17 | `QuizService::cleanAnswers` (PHP) | Refuses an incomplete quiz and an answer that does not exist | [0, 0] / 8 answers with one = 99 | two clear errors | Refused: “Answer every question of the quiz.” / Refused: “One of the quiz answers is not valid. Please retake the quiz.” — **Pass** |
| UT-18 | `AttachmentStore::sniff` (PHP) | Recognises a file by its contents, not its name | bytes of a PDF, a PNG and a text file | pdf, png, null | ["pdf","png",null] — **Pass** |
| UT-19 | `StatePresenter::maskIds` (PHP) | Hides other students in an attendee list but keeps the count and the viewer | ['u1', 'me', 'u3'], viewer 'me' | ['hidden', 'me', 'hidden'] | ["hidden","me","hidden"] — **Pass** |
| UT-20 | `Notifier::emailHtml` (PHP) | Escapes text in e-mails so names cannot inject HTML | subject '<b>x</b>', body '<script>' | no raw <script> or <b> in the HTML | text escaped — **Pass** |
| UT-21 | `ApplicationWorkflow::closedReason` (PHP) | Accepts applications while recruitment is open and before the deadline | status open, deadline tomorrow | null (open) | null — **Pass** |
| UT-22 | `ApplicationWorkflow::closedReason` (PHP) | Refuses applications after the end date | status open, deadline yesterday | message “The recruitment period has ended …” | refused: period has ended — **Pass** |
| UT-23 | `Router::ROUTES` (PHP) | Every API action is handled by an existing controller method | 54 routes | each route points to a public controller method | 54 routes, all valid — **Pass** |
| UT-24 | `parseStudentEmail` (TypeScript) | The sign-up form reads the student ID from the e-mail | kareem2401469@miuegypt.edu.eg | ID 2401469, year 24 | {"name":"kareem","year":24,"studentId":"2401469"} — **Pass** |
| UT-25 | `studentEmailError` (TypeScript) | The sign-up form explains a wrong e-mail before sending it | kareem@gmail.com | message with the example address | Use your MIU student e-mail: your name followed by your 7-digit student ID, for example kareem2401469@miuegypt.edu.eg. — **Pass** |
| UT-26 | `studentEmailError` (TypeScript) | Accepts a valid student e-mail | laila2404517@miuegypt.edu.eg | null (no error) | null — **Pass** |
| UT-27 | `isMiuEmail` (TypeScript) | Club-manager logins must be university addresses | robotics@miuegypt.edu.eg, robotics@gmail.com | true, false | [true,false] — **Pass** |
| UT-28 | `passwordError` (TypeScript) | Same password rule as the server | Ab1 / onlyletters / Manager#123 | too short / needs a number or symbol / accepted | ["Use at least 8 characters.","Use letters and at least one number or symbol.",null] — **Pass** |
| UT-29 | `canManageClub` (TypeScript) | A manager can manage only their own club; the administrator any club | manager of acpc → acpc, warsha; admin → warsha | true, false, true | [true,false,true] — **Pass** |
| UT-30 | `postableClubs` (TypeScript) | Only a club’s own manager can post for it; students and the administrator cannot | manager of acpc, admin, student; clubs acpc and warsha | ['acpc'], [], [] | [["acpc"],[],[]] — **Pass** |
| UT-31 | `isStudent` (TypeScript) | Only students take the quiz, apply and register | student, club_admin, platform_admin | true, false, false | [true,false,false] — **Pass** |
| UT-32 | `navFor` (TypeScript) | The student menu has the quiz, My Clubs, My Applications and My Events | role 'student' | Club Quiz, My Clubs, My Applications, My Events present; no dashboards | Home, Explore Clubs, Events, Club Quiz, My Clubs, My Applications, My Events — **Pass** |
| UT-33 | `navFor` (TypeScript) | The club-manager menu has Club Events and the dashboard, but no student pages | role 'club_admin' | Club Events + Club Manager Dashboard; no quiz, My Clubs, My Applications or My Events | Home, Explore Clubs, Club Events, Club Manager Dashboard, Analytics — **Pass** |
| UT-34 | `navFor` (TypeScript) | The administrator menu has the Administrator Dashboard and no student pages | role 'platform_admin' | Administrator Dashboard; no quiz or My pages | Home, Explore Clubs, Events, Administrator Dashboard, Analytics — **Pass** |
| UT-35 | `compactNumber / initials` (TypeScript) | Numbers and names are shown in a short, readable form | 1500, 980; "Laila Ibrahim" | 1.5K, 980; LI | ["1.5K","980","LI"] — **Pass** |
| UT-36 | `filterEvents` (TypeScript) | Search events by club | club 'acpc' | events a and c | ["a","c"] — **Pass** |
| UT-37 | `filterEvents` (TypeScript) | Search events by date range | from today to today + 5 days | events a and b | ["a","b"] — **Pass** |
| UT-38 | `filterEvents` (TypeScript) | Search events by category (event type) and by text | tab 'Concert'; text 'theatre' | ['b'] and ['c'] | [["b"],["c"]] — **Pass** |
| UT-39 | `filterEvents` (TypeScript) | “Only with free spots” hides full events | event b is full (2 of 2) | events a and c | ["a","c"] — **Pass** |
| UT-40 | `buildReport` (TypeScript) | Counts events, registrations, attendance and applications per club, filtered by club and dates | club acpc; 2 events (3 registrations, 2 attended); 2 applications, 1 accepted | events 2, registrations 3, attended 2, applications 2, accepted 1 | {"rows":1,"events":2,"registrations":3,"attended":2,"applications":2,"accepted":1} — **Pass** |
| UT-41 | `toCsv / clubCsvRows` (TypeScript) | The downloaded report is valid CSV (quotes escaped) with the attendance percentage | club named Theatre "MIU", 4 registrations, 3 attended | quotes doubled in the name; attendance 75 % | "Theatre ""MIU""","Art & Design","1","4","3","75","0","0","0" — **Pass** |

## API (integration) test cases

| Test ID | Scenario | SRS ID | Status |
|---|---|---|---|
| IT-01 | health check reaches the database | NFR-14 | **Pass** |
| IT-02 | reset demo data (admin) | SR-02 | **Pass** |
| IT-03 | POST without the CSRF header is refused | NFR-10 | **Pass** |
| IT-04 | wrong password is rejected with a generic message | NFR-10, NFR-09 | **Pass** |
| IT-05 | password hashes are never sent to the browser | NFR-10 | **Pass** |
| IT-06 | a student cannot use club-manager or admin actions | SR-02, NFR-10 | **Pass** |
| IT-07 | a club manager cannot manage another club | SR-03 | **Pass** |
| IT-08 | students only receive their own applications and notifications | NFR-12 | **Pass** |
| IT-09 | too many failed logins lock the address for 15 minutes | NFR-10 | **Pass** |
| IT-10 | sign-up only accepts university e-mails | SR-01 | **Pass** |
| IT-11 | sign-up needs the student e-mail format nameYYNNNNN | SR-01 | **Pass** |
| IT-12 | sign-up checks the entry year in the e-mail | SR-01 | **Pass** |
| IT-13 | sign-up rejects weak passwords | SR-01, NFR-10 | **Pass** |
| IT-14 | sign-up creates an inactive account and sends an activation e-mail | SR-01, SR-04 | **Pass** |
| IT-15 | a second e-mail with the same student ID is refused | SR-01 | **Pass** |
| IT-16 | duplicate e-mail is refused | SR-01 | **Pass** |
| IT-17 | activation link from the inbox activates and logs in | SR-01 | **Pass** |
| IT-18 | password reset link changes the password | SR-01, NFR-10 | **Pass** |
| IT-19 | change password needs the current password | NFR-10 | **Pass** |
| IT-20 | club manager publishes a post; members are notified | SR-03, SR-04 | **Pass** |
| IT-21 | like toggles and the count follows | SR-02 | **Pass** |
| IT-22 | comments are validated and saved | NFR-09 | **Pass** |
| IT-23 | comments: the author edits and deletes; others cannot edit | SR-02, NFR-10 | **Pass** |
| IT-24 | comments: the post's club manager and the admin can remove a comment (logged) | SR-03, NFR-13 | **Pass** |
| IT-25 | save a post | SR-02 | **Pass** |
| IT-26 | attachments: students only, real file types only | SR-12 | **Pass** |
| IT-27 | application is checked against the club form (required answers) | SR-12, NFR-09 | **Pass** |
| IT-28 | student saves a draft, then submits; managers are notified | SR-13, SR-14, SR-04 | **Pass** |
| IT-29 | Warsha manager creates interview slots (no duplicates) | SR-15 | **Pass** |
| IT-30 | manager invites; student books one slot; a slot cannot be double-booked | SR-15, NFR-16 | **Pass** |
| IT-31 | interview result: score validated, acceptance creates membership | SR-16, SR-14 | **Pass** |
| IT-32 | event validation (end after start, future date) | SR-06, NFR-09 | **Pass** |
| IT-33 | event dates: registration closes today or later, on or before the event | SR-06, NFR-09 | **Pass** |
| IT-34 | manager creates an event with capacity 1 | SR-06 | **Pass** |
| IT-35 | editing an event: changed dates cannot be in the past; a past event can still be fixed | SR-06, SR-07, NFR-09 | **Pass** |
| IT-36 | register; full event refuses; waiting list; cancel promotes the next student | SR-08, SR-09, NFR-16 | **Pass** |
| IT-37 | capacity cannot drop below registrations | SR-08 | **Pass** |
| IT-38 | confirm attendance, check-in, then cancel the event notifies attendees | SR-10, SR-04 | **Pass** |
| IT-39 | every club has quiz tags (the five original clubs keep their quiz match) | SR-18 | **Pass** |
| IT-40 | quiz: the server calculates and saves the result; a retake replaces it | SR-19, SR-20, NFR-12 | **Pass** |
| IT-41 | event approval: an event set back to pending is hidden and takes no registrations | SR-07 | **Pass** |
| IT-42 | recruitment period: after the end date no application is accepted | SR-11, SR-13 | **Pass** |
| IT-43 | recruitment dates: a changed start or end date cannot be in the past | SR-11, NFR-09 | **Pass** |
| IT-44 | role limits: admin cannot post; managers cannot register, join a waitlist or take the quiz | SR-02, SR-03 | **Pass** |
| IT-45 | image upload: managers upload real images; students and fake images are refused | SR-25, NFR-10 | **Pass** |
| IT-46 | a post can carry an uploaded image | SR-03 | **Pass** |
| IT-47 | admin adds a club with a logo, cover photo and description; others cannot | SR-25, NFR-18 | **Pass** |
| IT-48 | the new club's manager logs in and edits the profile and cover, but not the name | SR-01, SR-03, SR-18 | **Pass** |
| IT-49 | admin adds a second manager; e-mail must be new | SR-01, SR-25 | **Pass** |
| IT-50 | privacy: visitors and students don't get other students' e-mails, IDs or attendee lists | NFR-10, NFR-12 | **Pass** |
| IT-51 | attachment download: applicant, that club's manager and admin only | SR-12, NFR-12 | **Pass** |
| IT-52 | member counts are the real number of members; accepted applicants are members | SR-14, SR-23 | **Pass** |
| IT-53 | only the administrator can reset the demo data | SR-02 | **Pass** |
| IT-54 | admin suspends a student, who can no longer log in | SR-02, NFR-13 | **Pass** |
| IT-55 | admin sees the activity log; students do not | NFR-13 | **Pass** |
| IT-56 | mark all notifications read | SR-04 | **Pass** |
| IT-57 | logout ends the session | NFR-10 | **Pass** |
| IT-58 | club managers are notified when a student joins or leaves | SR-04, SR-28 | **Pass** |
| IT-59 | reset the demo data after the tests | SR-02 | **Pass** |

## 6.2 Test traceability

| Test ID | SRS ID |
|---|---|
| UT-01 | SR-01 |
| UT-02 | SR-01 |
| UT-03 | SR-01 |
| UT-04 | SR-01, NFR-09 |
| UT-05 | SR-01, NFR-10 |
| UT-06 | SR-01, NFR-10 |
| UT-07 | SR-01, NFR-10 |
| UT-08 | NFR-09 |
| UT-09 | NFR-09 |
| UT-10 | SR-06 |
| UT-11 | SR-12 |
| UT-12 | NFR-06, SR-18 |
| UT-13 | SR-19 |
| UT-14 | SR-18 |
| UT-15 | SR-22 |
| UT-16 | SR-19 |
| UT-17 | SR-19, NFR-09 |
| UT-18 | SR-12 |
| UT-19 | NFR-12 |
| UT-20 | NFR-10 |
| UT-21 | SR-13 |
| UT-22 | SR-13 |
| UT-23 | NFR-17, SR-02 |
| UT-24 | SR-01 |
| UT-25 | SR-01, NFR-09 |
| UT-26 | SR-01 |
| UT-27 | SR-01 |
| UT-28 | SR-01, NFR-10 |
| UT-29 | SR-03 |
| UT-30 | SR-03 |
| UT-31 | SR-02 |
| UT-32 | SR-02 |
| UT-33 | SR-02 |
| UT-34 | SR-02 |
| UT-35 | NFR-09 |
| UT-36 | SR-05 |
| UT-37 | SR-05 |
| UT-38 | SR-05 |
| UT-39 | SR-08 |
| UT-40 | SR-23, SR-24 |
| UT-41 | SR-24 |
| IT-01 | NFR-14 |
| IT-02 | SR-02 |
| IT-03 | NFR-10 |
| IT-04 | NFR-10, NFR-09 |
| IT-05 | NFR-10 |
| IT-06 | SR-02, NFR-10 |
| IT-07 | SR-03 |
| IT-08 | NFR-12 |
| IT-09 | NFR-10 |
| IT-10 | SR-01 |
| IT-11 | SR-01 |
| IT-12 | SR-01 |
| IT-13 | SR-01, NFR-10 |
| IT-14 | SR-01, SR-04 |
| IT-15 | SR-01 |
| IT-16 | SR-01 |
| IT-17 | SR-01 |
| IT-18 | SR-01, NFR-10 |
| IT-19 | NFR-10 |
| IT-20 | SR-03, SR-04 |
| IT-21 | SR-02 |
| IT-22 | NFR-09 |
| IT-23 | SR-02, NFR-10 |
| IT-24 | SR-03, NFR-13 |
| IT-25 | SR-02 |
| IT-26 | SR-12 |
| IT-27 | SR-12, NFR-09 |
| IT-28 | SR-13, SR-14, SR-04 |
| IT-29 | SR-15 |
| IT-30 | SR-15, NFR-16 |
| IT-31 | SR-16, SR-14 |
| IT-32 | SR-06, NFR-09 |
| IT-33 | SR-06, NFR-09 |
| IT-34 | SR-06 |
| IT-35 | SR-06, SR-07, NFR-09 |
| IT-36 | SR-08, SR-09, NFR-16 |
| IT-37 | SR-08 |
| IT-38 | SR-10, SR-04 |
| IT-39 | SR-18 |
| IT-40 | SR-19, SR-20, NFR-12 |
| IT-41 | SR-07 |
| IT-42 | SR-11, SR-13 |
| IT-43 | SR-11, NFR-09 |
| IT-44 | SR-02, SR-03 |
| IT-45 | SR-25, NFR-10 |
| IT-46 | SR-03 |
| IT-47 | SR-25, NFR-18 |
| IT-48 | SR-01, SR-03, SR-18 |
| IT-49 | SR-01, SR-25 |
| IT-50 | NFR-10, NFR-12 |
| IT-51 | SR-12, NFR-12 |
| IT-52 | SR-14, SR-23 |
| IT-53 | SR-02 |
| IT-54 | SR-02, NFR-13 |
| IT-55 | NFR-13 |
| IT-56 | SR-04 |
| IT-57 | NFR-10 |
| IT-58 | SR-04, SR-28 |
| IT-59 | SR-02 |

### Requirements and the tests that cover them

| SRS ID | Tests |
|---|---|
| SR-01 | UT-01, UT-02, UT-03, UT-04, UT-05, UT-06, UT-07, UT-24, UT-25, UT-26, UT-27, UT-28, IT-10, IT-11, IT-12, IT-13, IT-14, IT-15, IT-16, IT-17, IT-18, IT-48, IT-49 |
| SR-02 | UT-23, UT-31, UT-32, UT-33, UT-34, IT-02, IT-06, IT-21, IT-23, IT-25, IT-44, IT-53, IT-54, IT-59 |
| SR-03 | UT-29, UT-30, IT-07, IT-20, IT-24, IT-44, IT-46, IT-48 |
| SR-04 | IT-14, IT-20, IT-28, IT-38, IT-56, IT-58 |
| SR-05 | UT-36, UT-37, UT-38 |
| SR-06 | UT-10, IT-32, IT-33, IT-34, IT-35 |
| SR-07 | IT-35, IT-41 |
| SR-08 | UT-39, IT-36, IT-37 |
| SR-09 | IT-36 |
| SR-10 | IT-38 |
| SR-11 | IT-42, IT-43 |
| SR-12 | UT-11, UT-18, IT-26, IT-27, IT-51 |
| SR-13 | UT-21, UT-22, IT-28, IT-42 |
| SR-14 | IT-28, IT-31, IT-52 |
| SR-15 | IT-29, IT-30 |
| SR-16 | IT-31 |
| SR-17 | — (checked by review or a usability test, see below) |
| SR-18 | UT-12, UT-14, IT-39, IT-48 |
| SR-19 | UT-13, UT-16, UT-17, IT-40 |
| SR-20 | IT-40 |
| SR-21 | — (checked by review or a usability test, see below) |
| SR-22 | UT-15 |
| SR-23 | UT-40, IT-52 |
| SR-24 | UT-40, UT-41 |
| SR-25 | IT-45, IT-47, IT-49 |
| NFR-01 | — (checked by review or a usability test, see below) |
| NFR-02 | — (checked by review or a usability test, see below) |
| NFR-03 | — (checked by review or a usability test, see below) |
| NFR-04 | — (checked by review or a usability test, see below) |
| NFR-05 | — (checked by review or a usability test, see below) |
| NFR-06 | UT-12 |
| NFR-07 | — (checked by review or a usability test, see below) |
| NFR-08 | — (checked by review or a usability test, see below) |
| NFR-09 | UT-04, UT-08, UT-09, UT-17, UT-25, UT-35, IT-04, IT-22, IT-27, IT-32, IT-33, IT-35, IT-43 |
| NFR-10 | UT-05, UT-06, UT-07, UT-20, UT-28, IT-03, IT-04, IT-05, IT-06, IT-09, IT-13, IT-18, IT-19, IT-23, IT-45, IT-50, IT-57 |
| NFR-11 | — (checked by review or a usability test, see below) |
| NFR-12 | UT-19, IT-08, IT-40, IT-50, IT-51 |
| NFR-13 | IT-24, IT-54, IT-55 |
| NFR-14 | IT-01 |
| NFR-15 | — (checked by review or a usability test, see below) |
| NFR-16 | IT-30, IT-36 |
| NFR-17 | UT-23 |
| NFR-18 | IT-47 |
| SR-28 | IT-58 |

Requirements without an automated test are about speed, availability, browsers, phones, HTTPS or ease of use (for example NFR-01 to NFR-08, NFR-11, NFR-14, NFR-15). They are checked by hand, by a usability test with new students, or on the production server, not by unit or API tests.
