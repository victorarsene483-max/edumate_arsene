import { lazy, Suspense, useState, useEffect } from "react";
import { DashboardProvider } from "./DashboardContext.jsx";
import OverviewStats from "./OverviewStats.jsx";
import Sidebar from "./Sidebar.jsx";
import TopBar from "./TopBar.jsx";
import MyUnits from "./MyUnits.jsx";
import UpcomingDeadlines from "./UpcomingDeadlines.jsx";
import StudyTime from "./Studytime.jsx";
import TodaysSchedule from "./TodaysSchedule.jsx";
import TasksDueSoon from "./TasksDueSoon.jsx";
import Documents from "./Documents.jsx";
import AIAssistant from "./AIAssistant.jsx";
import Login from "./Login.jsx";
import CommandPalette from "./CommandPalette.jsx";
import { apiFetch, getToken, setToken, clearToken } from "./api.js";
import { getPageFromHash, navigateToPage } from "./router.js";
import { Skeleton, NetworkBanner } from "./SharedUI.jsx";
import { useShareTarget } from "./useShareTarget";
import "./App.css";

const UnitsPage = lazy(() => import("./UnitPage.jsx"));
const AssignmentsPage = lazy(() => import("./AssignmentsPage.jsx"));
const CalendarPage = lazy(() => import("./CalendarPage.jsx"));
const StudySessionsPage = lazy(() => import("./StudySessionsPage.jsx"));
const AssistantPage = lazy(() => import("./AssistantPage.jsx"));
const NotesPage = lazy(() => import("./NotesPage.jsx"));
const ResourcesPage = lazy(() => import("./ResourcesPage.jsx"));
const GradesPage = lazy(() => import("./GradesPage.jsx"));
const SettingsPage = lazy(() => import("./SettingsPage.jsx"));

const GOOGLE_ERRORS = {
  google_failed: "Google sign-in didn't work. Please try again.",
  google_unverified:
    "Your Google email isn't verified. Use another account or sign up with email.",
  google_cancelled: "Google sign-in was cancelled.",
};

// Runs once at load, before the router or session check read the URL.
// After Google sign-in the backend redirects to /#google_token=... or /#google_error=...
function consumeGoogleResult() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get("google_token");
  const error = params.get("google_error");
  if (!token && !error) return "";

  // Clean the URL first so the token never stays in the address bar or history
  window.history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search
  );

  if (token) {
    setToken(token);
    return "";
  }
  return GOOGLE_ERRORS[error] || GOOGLE_ERRORS.google_failed;
}

const googleError = consumeGoogleResult();

function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState(() => getPageFromHash());
  const [checkingSession, setCheckingSession] = useState(Boolean(getToken()));
  const [share, clearShare] = useShareTarget(user); // after `user` exists, before any early return

  useEffect(() => {
    function onHashChange() {
      setPage(getPageFromHash());
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    apiFetch("/api/auth/me")
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setCheckingSession(false));
  }, []);

  function handleNavigate(nextPage) {
    setPage(nextPage);
    navigateToPage(nextPage);
  }

  function handleLogout() {
    clearToken();
    localStorage.removeItem("edumate_assignments");
    localStorage.removeItem("edumate_units");
    handleNavigate("Dashboard");
    setUser(null);
  }

  if (checkingSession) {
    return (
      <div className="app-session-loader">
        <div className="orbit-loader" aria-hidden="true" />
        <span>Loading your Student OS…</span>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={setUser} initialError={googleError} />;
  }

  function renderActivePage() {
    if (page === "Documents") return <Documents />;
    if (page === "My Units") return <UnitsPage />;
    if (page === "Assignments") return <AssignmentsPage />;
    if (page === "Calendar") return <CalendarPage />;
    if (page === "Study Sessions") return <StudySessionsPage />;
    if (page === "AI Assistant") return <AssistantPage />;
    if (page === "Notes") return <NotesPage />;
    if (page === "Resources") return <ResourcesPage />;
    if (page === "Grades") return <GradesPage />;
    if (page === "Settings")
      return <SettingsPage user={user} onLogout={handleLogout} />;

    return (
      <>
        <div className="dashboard-body">
          <div className="main-column">
            <OverviewStats />
            <div className="units-deadlines-grid">
              <MyUnits onViewAll={() => handleNavigate("My Units")} />
              <UpcomingDeadlines />
            </div>
            <StudyTime onViewDetails={() => handleNavigate("Study Sessions")} />
          </div>
          <div className="right-column">
            <TodaysSchedule />
            <AIAssistant userName={user.name} />
          </div>
        </div>
        <TasksDueSoon />
      </>
    );
  }

  return (
    <DashboardProvider>
      <a className="skip-to-content" href="#main-content">
        Skip to content
      </a>
      <div className="app-layout">
        <Sidebar
          user={user}
          onLogout={handleLogout}
          activeItem={page}
          onNavigate={handleNavigate}
        />
        <main id="main-content" className="app-main" tabIndex={-1}>
          <NetworkBanner />
          <TopBar user={user} />
          <Suspense fallback={<Skeleton height={120} count={3} />}>
            {renderActivePage()}
          </Suspense>
        </main>
      </div>
      <CommandPalette onNavigate={handleNavigate} />

      {share && (
        <div className={`share-banner ${share.type}`} role="status">
          <span>{share.message}</span>
          <button onClick={clearShare} aria-label="Dismiss">×</button>
        </div>
      )}
    </DashboardProvider>
  );
}

export default App;