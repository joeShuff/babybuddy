import "@fontsource-variable/instrument-sans/wght.css";
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "@fontsource/dm-mono/latin-400.css";
import "@fontsource/dm-mono/latin-ext-400.css";
import { useEffect } from "react";
import PullToRefresh from "pulltorefreshjs";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { classicUrl } from "./api";
import { Layout } from "./components/Layout";
import { PageState } from "./components/ui";
import { config } from "./config";
import {
  LoginPage,
  PasswordResetConfirmPage,
  PasswordResetPage,
} from "./pages/Account";
import { ChildDashboardPage, DashboardPage } from "./pages/Dashboard";
import { ConfirmPage, FormPage } from "./pages/Form";
import { ListPage } from "./pages/List";
import { ReportListPage, ReportPage } from "./pages/Reports";
import { TagPage } from "./pages/Tag";
import { ChildTimelinePage, TimelinePage } from "./pages/Timeline";
import { TimerPage } from "./pages/Timer";
import {
  AddDevicePage,
  SettingsFormPage,
  UserSettingsPage,
} from "./pages/User";
import { WelcomePage } from "./pages/Welcome";
import { byPath, resources } from "./resources";
import { REFRESH, SessionProvider } from "./session";
import "./styles.css";

/** Opens a page that does not exist here yet in the classic UI. */
function ClassicPage() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.location.replace(classicUrl(pathname + search));
  }, [pathname, search]);
  return <PageState />;
}

// The paths match those of the Django pages. Each page here also has to be in
// `page_patterns` in `ui/urls.py`.
function Pages() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="reset" element={<PasswordResetPage />} />
      <Route path="reset/:uid/:token" element={<PasswordResetConfirmPage />} />
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/dashboard/" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="welcome" element={<WelcomePage />} />
        <Route path="timeline" element={<TimelinePage />} />
        <Route path="children/:slug" element={<ChildTimelinePage />} />
        <Route
          path="children/:slug/dashboard"
          element={<ChildDashboardPage />}
        />
        <Route path="children/:slug/reports" element={<ReportListPage />} />
        <Route path="children/:slug/reports/*" element={<ReportPage />} />
        <Route path="timers/:id" element={<TimerPage />} />
        <Route path="tags/:slug" element={<TagPage />} />
        <Route
          path="users/:id/unlock"
          element={<ConfirmPage resource={byPath.users} action="Unlock" />}
        />
        <Route
          path="feedings/bottle/add"
          element={
            <FormPage
              key="bottle"
              resource={byPath.feedings}
              title="Add a Bottle Feeding"
            />
          }
        />
        {resources.map((resource) => (
          <Route key={resource.path} path={resource.path}>
            <Route
              index
              element={<ListPage key={resource.path} resource={resource} />}
            />
            <Route path="add" element={<FormPage resource={resource} />} />
            <Route
              path={resource.editPath ? ":id/edit" : ":id"}
              element={<FormPage resource={resource} />}
            />
            <Route
              path=":id/delete"
              element={<ConfirmPage resource={resource} />}
            />
          </Route>
        ))}
        <Route path="user/settings" element={<UserSettingsPage />} />
        <Route
          path="user/password"
          element={<SettingsFormPage key="password" title="Change Password" />}
        />
        <Route path="user/add-device" element={<AddDevicePage />} />
        <Route
          path="settings"
          element={<SettingsFormPage key="site" title="Site Settings" />}
        />
        <Route path="*" element={<ClassicPage />} />
      </Route>
    </Routes>
  );
}

// The page may be out of date when going back to it from the classic UI.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) window.location.reload();
});

PullToRefresh.init({
  mainElement: "#root",
  shouldPullToRefresh: () =>
    !window.scrollY && !document.querySelector("dialog[open]"),
  onRefresh: () => {
    window.dispatchEvent(new Event(REFRESH));
  },
});

createRoot(document.getElementById("root")!).render(
  <BrowserRouter basename={config.base.replace(/\/$/, "") || "/"}>
    <SessionProvider>
      <Pages />
    </SessionProvider>
  </BrowserRouter>,
);
