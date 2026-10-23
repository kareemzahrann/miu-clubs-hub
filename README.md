# MIU Clubs Hub

A frontend prototype of a centralized clubs platform for Misr International University students: discover clubs, follow their posts, apply when recruitment opens, track interview dates, and register for events. Includes Club Admin and Platform Admin dashboards.

Built with **React 18 + Vite + TypeScript**, **Tailwind CSS**, **React Router**, **Lucide** icons and **Recharts**. There is no backend: all data is realistic mock data persisted in `localStorage`.

> The clubs, people and events are fictional sample data for a software engineering prototype. They are not claims about official MIU organizations.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build in dist/
npm run build:single # one self-contained dist-single/index.html (easy to share)
npm run typecheck
```

## Demo accounts

Use the buttons on the login page, or log in manually. Password for all: `Demo@1234`

| Role | Email | Lands on |
|---|---|---|
| Student | laila.ibrahim@miuegypt.edu.eg | Home feed |
| Club Admin (IEEE Student Branch) | youssef.hamdy@miuegypt.edu.eg | Club Dashboard |
| Platform Admin (Student Activities Office) | student.activities@miuegypt.edu.eg | Admin Dashboard |

Switch accounts any time from the account menu (your avatar, top right). **Reset demo data** in the same menu restores the original seed.

## A 3-minute walkthrough

1. **Student**: like and comment on posts, switch between For You / Following / Latest, save a post.
2. Open **Explore Clubs**, filter by category or “Recruitment open”, open **MIU Robotics Club → Apply Now**. Read the requirements, submit the form (try submitting empty to see validation).
3. Check **My Applications**: GDSC shows a scheduled interview with a countdown; IEEE says *Interview date not announced yet*.
4. Register for an event, then see it under **My Events**. Arduino Bootcamp is full, so registration is blocked.
5. Switch to **Club Admin** → Applications → review **Laila Ibrahim** → *Schedule interview*. Publish a post, create an event (it goes to the approval queue).
6. Switch to **Platform Admin** → approve the pending event and clubs, manage students, open **Reports & analytics**.
7. Switch back to **Student**: the new interview appears on the Home dashboard and in Notifications.

## Project structure

```
src/
  components/
    layout/         TopBar (navbar, search, notifications, account menu), mobile drawer + tab bar, right rail
    feed/           PostCard (likes, comments, share, save), PostEditor
    clubs/          ClubCard, ClubActionButton (join / apply / status logic)
    events/         EventCard, EventRegisterButton, EventEditor
    applications/   RequirementsPanel, InterviewCard, StatusTimeline, ApplicationReview
    notifications/  NotificationRow
    charts/         Recharts wrappers with a colour-blind-checked palette
    ui/             Button, Form controls, Modal/ConfirmDialog, Toasts, Badges, Skeletons
  data/             Seed data (clubs, posts, events, users, applications) + analytics builder
  hooks/            useSelectors (derived data), useFakeLoading, useDebounced
  lib/              utils, permissions, storage, images (with offline fallback art)
  pages/            Route screens, incl. auth/ and admin/
  store/            AppStore: state + all business actions, persisted to localStorage
```

Business rules (duplicate applications, full events, deadlines, who can manage what, notifications on status changes) live in `src/store/AppStore.tsx`, not in the components.

## Demo-only vs. production

This is deliberately a frontend prototype. Before production you would need:

- **Authentication**: replace the localStorage accounts (plain-text demo passwords) with MIU SSO or a real auth server, hashed passwords, and server sessions.
- **Authorization**: role checks in `lib/permissions.ts` only hide UI. Every rule must be enforced by the API, since anyone can edit localStorage.
- **Persistence**: swap `AppStore` actions for API calls; the action signatures already return `{ ok, error }` results to make that easy.
- **Images**: remote photos come from Unsplash with generated fallback artwork when offline. Production would use uploaded club media.

## Routing

The app uses `HashRouter` so deep links work on any static host and from a single HTML file. If you deploy behind a server that rewrites unknown paths to `index.html`, you can switch to `BrowserRouter` in `src/App.tsx`.
