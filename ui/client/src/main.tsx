import "@fontsource-variable/figtree/wght.css";
import PullToRefresh from "pulltorefreshjs";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { Layout } from "./components/Layout";
import { PageState } from "./components/ui";
import { config } from "./config";
import {
  LoginPage,
  PasswordResetConfirmPage,
  PasswordResetPage,
} from "./pages/Account";
import { ChildPage, TimelinePage } from "./pages/Child";
import { ChildDashboardPage, DashboardPage } from "./pages/Dashboard";
import { ConfirmPage, FormPage } from "./pages/Form";
import { ListPage } from "./pages/List";
import { ReportListPage, ReportPage } from "./pages/Reports";
import { TagPage } from "./pages/Tag";
import { TimerPage } from "./pages/Timer";
import {
  AddDevicePage,
  SettingsFormPage,
  UserSettingsPage,
} from "./pages/User";
import { WelcomePage } from "./pages/Welcome";
import { byPath, resources } from "./resources";
import { REFRESH, SessionProvider, useSession } from "./session";
import "./styles.css";

function RequireLogin() {
  const { session } = useSession();
  const { pathname, search } = useLocation();
  if (!session.user) {
    const next = encodeURIComponent(pathname + search);
    return <Navigate to={`/login/?next=${next}`} replace />;
  }
  return <Outlet />;
}

// The paths match those of the Django pages, so that switching between the two
// keeps the current page.
function Pages() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="reset" element={<PasswordResetPage />} />
      <Route path="reset/:uid/:token" element={<PasswordResetConfirmPage />} />
      <Route element={<RequireLogin />}>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/dashboard/" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="welcome" element={<WelcomePage />} />
          <Route path="timeline" element={<TimelinePage />} />

          <Route path="children/:id">
            <Route index element={<ChildPage />} />
            <Route path="dashboard" element={<ChildDashboardPage />} />
            <Route path="reports" element={<ReportListPage />} />
            <Route path="reports/*" element={<ReportPage />} />
          </Route>
          <Route path="tags/:id" element={<TagPage />} />
          <Route path="timers/:id" element={<TimerPage />} />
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
            element={
              <SettingsFormPage key="password" title="Change Password" />
            }
          />
          <Route path="user/add-device" element={<AddDevicePage />} />
          <Route
            path="settings"
            element={<SettingsFormPage key="site" title="Site Settings" />}
          />
          <Route path="*" element={<PageState error={404} />} />
        </Route>
      </Route>
    </Routes>
  );
}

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
