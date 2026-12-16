import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppStoreProvider } from './store/AppStore';
import { ToastProvider } from './components/ui/Toast';
import { AppLayout, RoleGate } from './components/layout/AppLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ActivatePage, CheckEmailPage, DemoInboxPage, ResetPasswordPage } from './pages/auth/MailPages';
import { QuizPage } from './pages/QuizPage';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { ClubProfilePage } from './pages/ClubProfilePage';
import { ApplyPage } from './pages/ApplyPage';
import { EventsPage } from './pages/EventsPage';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { MyEventsPage } from './pages/MyEventsPage';
import { MyApplicationsPage } from './pages/MyApplicationsPage';
import { MyClubsPage } from './pages/MyClubsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotFoundPage, PostDetailPage, SavedPage, SearchPage } from './pages/MiscPages';
import { ClubAdminPage } from './pages/admin/ClubAdminPage';
import { PlatformAdminPage } from './pages/admin/PlatformAdminPage';
import { AnalyticsPage } from './pages/AnalyticsPage';

// HashRouter keeps deep links working on any static host (GitHub Pages, Netlify drop, a shared HTML file).
// Swap for BrowserRouter if you deploy behind a server that rewrites unknown paths to index.html.
export default function App() {
  return (
    <ToastProvider>
      <AppStoreProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/check-email" element={<CheckEmailPage />} />
            <Route path="/activate/:token" element={<ActivatePage />} />
            <Route path="/reset/:token" element={<ResetPasswordPage />} />
            <Route path="/inbox" element={<DemoInboxPage />} />
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="explore" element={<ExplorePage />} />
              <Route
                path="quiz"
                element={
                  <RoleGate roles={['student']}>
                    <QuizPage />
                  </RoleGate>
                }
              />
              <Route path="clubs/:id" element={<ClubProfilePage />} />
              <Route
                path="clubs/:id/apply"
                element={
                  <RoleGate roles={['student']}>
                    <ApplyPage />
                  </RoleGate>
                }
              />
              <Route path="events" element={<EventsPage />} />
              <Route path="events/:id" element={<EventDetailsPage />} />
              <Route path="posts/:id" element={<PostDetailPage />} />
              <Route
                path="my-clubs"
                element={
                  <RoleGate roles={['student']}>
                    <MyClubsPage />
                  </RoleGate>
                }
              />
              <Route path="applications" element={<RoleGate roles={['student']}><MyApplicationsPage /></RoleGate>} />
              <Route
                path="my-events"
                element={
                  <RoleGate roles={['student']}>
                    <MyEventsPage />
                  </RoleGate>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="saved" element={<SavedPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="search" element={<SearchPage />} />
              <Route
                path="club-admin"
                element={
                  <RoleGate roles={['club_admin']}>
                    <ClubAdminPage />
                  </RoleGate>
                }
              />
              <Route
                path="admin"
                element={
                  <RoleGate roles={['platform_admin']}>
                    <PlatformAdminPage />
                  </RoleGate>
                }
              />
              <Route
                path="analytics"
                element={
                  <RoleGate roles={['club_admin', 'platform_admin']}>
                    <AnalyticsPage />
                  </RoleGate>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </AppStoreProvider>
    </ToastProvider>
  );
}
