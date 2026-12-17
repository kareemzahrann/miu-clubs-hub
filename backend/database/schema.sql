-- MIU Clubs Hub: MySQL / MariaDB schema
-- Import with:  mysql -u root < backend/database/schema.sql
-- (or open phpMyAdmin > Import). Then load the demo data with:  php backend/database/seed.php
--
-- Conventions
--   * All DATETIME columns hold UTC time (the API converts to/from ISO-8601).
--   * IDs are short strings (e.g. 'u_student', 'ev_x1y2z3') so the React app's routes keep working.
--   * Small structured values that are always read and written together with their row
--     (club recruitment settings, board, form fields, event schedule, application answers)
--     are stored as JSON text. Relationships (likes, memberships, registrations, ...) are real tables.

CREATE DATABASE IF NOT EXISTS miu_clubs_hub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE miu_clubs_hub;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS login_attempts, reminders_sent, activity_log, emails, notifications, application_drafts,
  application_history, interview_slots, applications, event_confirmations, event_attendance,
  event_waitlist, event_registrations, events, comments, post_saves, post_likes, posts,
  memberships, clubs, users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------- users
CREATE TABLE users (
  id                  VARCHAR(40)  NOT NULL PRIMARY KEY,
  name                VARCHAR(120) NOT NULL,
  email               VARCHAR(190) NOT NULL UNIQUE,
  student_id          VARCHAR(40)  NOT NULL DEFAULT '',
  faculty             VARCHAR(120) NOT NULL DEFAULT '',
  year                VARCHAR(60)  NOT NULL DEFAULT '',
  role                ENUM('student','club_admin','platform_admin') NOT NULL DEFAULT 'student',
  managed_club_id     VARCHAR(40)  NULL,
  avatar              MEDIUMTEXT   NULL,
  bio                 TEXT         NOT NULL,
  skills              TEXT         NOT NULL,            -- JSON array of strings
  interests           TEXT         NOT NULL,            -- JSON array of club categories
  joined_at           DATETIME(3)  NOT NULL,
  password_hash       VARCHAR(255) NOT NULL,            -- password_hash() / bcrypt
  status              ENUM('active','suspended') NOT NULL DEFAULT 'active',
  activated           TINYINT(1)   NOT NULL DEFAULT 0,
  activation_token    VARCHAR(80)  NULL,
  reset_token         VARCHAR(80)  NULL,
  reset_expires_at    DATETIME(3)  NULL,
  email_notifications TINYINT(1)   NOT NULL DEFAULT 1,
  quiz_result         TEXT         NULL,                -- JSON
  INDEX idx_users_role (role),
  INDEX idx_users_student_id (student_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------- clubs
CREATE TABLE clubs (
  id            VARCHAR(40)  NOT NULL PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  short_name    VARCHAR(60)  NOT NULL,
  category      VARCHAR(60)  NOT NULL,
  tagline       VARCHAR(255) NOT NULL DEFAULT '',
  description   TEXT         NOT NULL,
  mission       TEXT         NOT NULL,
  cover         VARCHAR(500) NOT NULL DEFAULT '',
  logo          VARCHAR(300) NULL,                      -- uploaded logo (api/media?f=...); built-in clubs use bundled logos
  quiz_tags     TEXT NULL,                              -- JSON list of club-quiz interests, e.g. ["coding"]
  quiz_reason   VARCHAR(500) NULL,                      -- "why this club" text on a quiz result
  logo_color    VARCHAR(20)  NOT NULL DEFAULT '#B51224',
  member_count  INT          NOT NULL DEFAULT 0,
  founded       SMALLINT     NOT NULL DEFAULT 2000,
  verified      TINYINT(1)   NOT NULL DEFAULT 0,
  featured      TINYINT(1)   NOT NULL DEFAULT 0,
  join_mode     ENUM('open','application') NOT NULL DEFAULT 'application',
  socials       TEXT         NOT NULL,                  -- JSON object
  board         TEXT         NOT NULL,                  -- JSON array {name, role, faculty}
  recruitment   MEDIUMTEXT   NOT NULL,                  -- JSON: status, dates, departments, form fields...
  approval      ENUM('approved','pending','rejected') NOT NULL DEFAULT 'pending',
  created_at    DATETIME(3)  NOT NULL,
  INDEX idx_clubs_category (category)
) ENGINE=InnoDB;

ALTER TABLE users ADD CONSTRAINT fk_users_club FOREIGN KEY (managed_club_id) REFERENCES clubs(id) ON DELETE SET NULL;

CREATE TABLE memberships (
  user_id     VARCHAR(40) NOT NULL,
  club_id     VARCHAR(40) NOT NULL,
  joined_at   DATETIME(3) NOT NULL,
  department  VARCHAR(120) NULL,
  PRIMARY KEY (user_id, club_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------- events (declared before posts: posts can link an event)
CREATE TABLE events (
  id                    VARCHAR(40)  NOT NULL PRIMARY KEY,
  club_id               VARCHAR(40)  NOT NULL,
  title                 VARCHAR(200) NOT NULL,
  type                  ENUM('Workshop','Competition','Seminar','Networking','Social') NOT NULL,
  summary               VARCHAR(500) NOT NULL DEFAULT '',
  description           TEXT         NOT NULL,
  image                 VARCHAR(500) NOT NULL DEFAULT '',
  start_at              DATETIME(3)  NOT NULL,
  end_at                DATETIME(3)  NOT NULL,
  location              VARCHAR(200) NOT NULL,
  capacity              INT          NOT NULL,
  registration_deadline DATETIME(3)  NOT NULL,
  schedule              TEXT         NOT NULL,          -- JSON array {time, title}
  allow_cancel          TINYINT(1)   NOT NULL DEFAULT 1,
  approval              ENUM('approved','pending','rejected') NOT NULL DEFAULT 'approved',
  status                ENUM('active','cancelled') NOT NULL DEFAULT 'active',
  created_at            DATETIME(3)  NOT NULL,
  FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE,
  INDEX idx_events_start (start_at)
) ENGINE=InnoDB;

CREATE TABLE event_registrations (
  event_id  VARCHAR(40) NOT NULL,
  user_id   VARCHAR(40) NOT NULL,
  seq       INT AUTO_INCREMENT UNIQUE,                  -- keeps registration order
  PRIMARY KEY (event_id, user_id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE event_waitlist (
  event_id  VARCHAR(40) NOT NULL,
  user_id   VARCHAR(40) NOT NULL,
  seq       INT AUTO_INCREMENT UNIQUE,                  -- first come, first served (SR-09)
  PRIMARY KEY (event_id, user_id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE event_attendance (
  event_id  VARCHAR(40) NOT NULL,
  user_id   VARCHAR(40) NOT NULL,
  PRIMARY KEY (event_id, user_id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE event_confirmations (
  event_id  VARCHAR(40) NOT NULL,
  user_id   VARCHAR(40) NOT NULL,
  PRIMARY KEY (event_id, user_id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------- posts
CREATE TABLE posts (
  id           VARCHAR(40)  NOT NULL PRIMARY KEY,
  club_id      VARCHAR(40)  NOT NULL,
  type         ENUM('general','announcement','recruitment','event','workshop','results','gallery') NOT NULL,
  text         TEXT         NOT NULL,
  images       TEXT         NOT NULL,                   -- JSON array of URLs
  pinned       TINYINT(1)   NOT NULL DEFAULT 0,
  event_id     VARCHAR(40)  NULL,
  author_name  VARCHAR(150) NOT NULL,
  base_likes   INT          NOT NULL DEFAULT 0,         -- likes from before the platform (seed); real likes are in post_likes
  created_at   DATETIME(3)  NOT NULL,
  FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
  INDEX idx_posts_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE post_likes (
  post_id VARCHAR(40) NOT NULL,
  user_id VARCHAR(40) NOT NULL,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE post_saves (
  post_id VARCHAR(40) NOT NULL,
  user_id VARCHAR(40) NOT NULL,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE comments (
  id           VARCHAR(40)  NOT NULL PRIMARY KEY,
  post_id      VARCHAR(40)  NOT NULL,
  author_id    VARCHAR(40)  NULL,
  author_name  VARCHAR(120) NOT NULL,
  text         VARCHAR(500) NOT NULL,
  created_at   DATETIME(3)  NOT NULL,
  edited_at    DATETIME(3)  NULL,                     -- set when the author edits the comment
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------- recruitment
CREATE TABLE applications (
  id               VARCHAR(40)  NOT NULL PRIMARY KEY,
  club_id          VARCHAR(40)  NOT NULL,
  user_id          VARCHAR(40)  NOT NULL,
  name             VARCHAR(120) NOT NULL,
  email            VARCHAR(190) NOT NULL,
  student_id       VARCHAR(40)  NOT NULL,
  faculty          VARCHAR(120) NOT NULL,
  year             VARCHAR(60)  NOT NULL,
  department       VARCHAR(120) NOT NULL,
  motivation       TEXT         NOT NULL,
  experience       TEXT         NOT NULL,
  availability     TEXT         NOT NULL,               -- JSON array
  portfolio        VARCHAR(500) NULL,
  status           ENUM('submitted','under_review','shortlisted','interview_scheduled','accepted','rejected') NOT NULL,
  submitted_at     DATETIME(3)  NOT NULL,
  updated_at       DATETIME(3)  NOT NULL,
  interview        TEXT         NULL,                   -- JSON copy of the booked slot details
  answers          MEDIUMTEXT   NULL,                   -- JSON: answers to the club's form (SR-12)
  invited_at       DATETIME(3)  NULL,
  slot_id          VARCHAR(40)  NULL,
  interview_score  DECIMAL(4,1) NULL,
  decision_note    TEXT         NULL,
  FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_app_user_club (user_id, club_id)
) ENGINE=InnoDB;

CREATE TABLE application_history (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  application_id  VARCHAR(40) NOT NULL,
  status          VARCHAR(30) NOT NULL,
  at              DATETIME(3) NOT NULL,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE interview_slots (
  id              VARCHAR(40)  NOT NULL PRIMARY KEY,
  club_id         VARCHAR(40)  NOT NULL,
  date            DATE         NOT NULL,                -- local (Cairo) date
  start_time      CHAR(5)      NOT NULL,                -- HH:mm local
  duration_min    INT          NOT NULL,
  mode            ENUM('in_person','online') NOT NULL,
  location        VARCHAR(200) NOT NULL,
  meeting_link    VARCHAR(500) NULL,
  contact_person  VARCHAR(150) NOT NULL,
  contact_email   VARCHAR(190) NOT NULL,
  instructions    TEXT         NOT NULL,
  booked_by       VARCHAR(40)  NULL UNIQUE,             -- application id; UNIQUE = one slot per application
  FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE,
  FOREIGN KEY (booked_by) REFERENCES applications(id) ON DELETE SET NULL,
  UNIQUE KEY uq_slot_time (club_id, date, start_time)
) ENGINE=InnoDB;

CREATE TABLE application_drafts (
  user_id     VARCHAR(40)  NOT NULL,
  club_id     VARCHAR(40)  NOT NULL,
  department  VARCHAR(120) NOT NULL DEFAULT '',
  answers     MEDIUMTEXT   NOT NULL,                    -- JSON
  updated_at  DATETIME(3)  NOT NULL,
  PRIMARY KEY (user_id, club_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------- notifications & mail
CREATE TABLE notifications (
  id          VARCHAR(40)  NOT NULL PRIMARY KEY,
  user_id     VARCHAR(40)  NOT NULL,
  kind        ENUM('application','interview','post','event','recruitment','system') NOT NULL,
  title       VARCHAR(255) NOT NULL,
  body        TEXT         NOT NULL,
  link        VARCHAR(255) NOT NULL,
  created_at  DATETIME(3)  NOT NULL,
  is_read     TINYINT(1)   NOT NULL DEFAULT 0,
  emailed     TINYINT(1)   NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, created_at)
) ENGINE=InnoDB;

-- Outgoing account e-mails (activation, password reset). Shown in the demo inbox;
-- a real deployment would also hand them to the university mail server.
CREATE TABLE emails (
  id        VARCHAR(40)  NOT NULL PRIMARY KEY,
  to_addr   VARCHAR(190) NOT NULL,
  user_id   VARCHAR(40)  NOT NULL,
  subject   VARCHAR(255) NOT NULL,
  body      TEXT         NOT NULL,
  link      VARCHAR(255) NULL,
  sent_at   DATETIME(3)  NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_emails_to (to_addr)
) ENGINE=InnoDB;

CREATE TABLE activity_log (
  id    VARCHAR(40)  NOT NULL PRIMARY KEY,
  text  VARCHAR(500) NOT NULL,
  at    DATETIME(3)  NOT NULL,
  INDEX idx_activity_at (at)
) ENGINE=InnoDB;

-- Failed logins, for brute-force protection (rows are cleared after a successful login).
CREATE TABLE login_attempts (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL,
  attempted_at  DATETIME(3)  NOT NULL,
  INDEX idx_login_attempts (email, attempted_at)
) ENGINE=InnoDB;

-- Files students attach to application forms (stored in backend/storage/attachments/).
CREATE TABLE attachments (
  id          CHAR(24)     NOT NULL PRIMARY KEY,
  user_id     VARCHAR(40)  NOT NULL,
  name        VARCHAR(150) NOT NULL,
  mime        VARCHAR(100) NOT NULL,
  ext         VARCHAR(8)   NOT NULL,
  size        INT          NOT NULL,
  created_at  DATETIME(3)  NOT NULL,
  INDEX idx_attachments_user (user_id)
) ENGINE=InnoDB;

-- Sign-up, resend-activation and password-reset requests, to limit how many e-mails can be triggered.
CREATE TABLE mail_requests (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  ip            VARCHAR(45)  NOT NULL,
  kind          VARCHAR(20)  NOT NULL,
  requested_at  DATETIME(3)  NOT NULL,
  INDEX idx_mail_requests (ip, requested_at)
) ENGINE=InnoDB;

-- SR-21: each reminder (event tomorrow / interview tomorrow) is sent once.
CREATE TABLE reminders_sent (
  reminder_key VARCHAR(120) NOT NULL PRIMARY KEY,
  sent_at      DATETIME(3)  NOT NULL
) ENGINE=InnoDB;
