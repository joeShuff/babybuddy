import { useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import { EntryForm } from "../components/EntryForm";
import { PageState, Toasts, useTitle } from "../components/ui";
import { config } from "../config";
import { t } from "../i18n";
import { loadPage, useData, useSession } from "../session";
import type { FormPayload } from "../types";

/** The frame around the pages for people who are not signed in. */
function AccountPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { session } = useSession();
  useTitle(title);
  return (
    <main className="account">
      <div className="account-brand">
        <img src={config.logo} width="56" height="56" alt="" />
        Baby Buddy
      </div>
      <div className="panel">
        <h1>{title}</h1>
        {children}
      </div>
      <form method="post" action={`${config.base}switch/`}>
        <input type="hidden" name="csrfmiddlewaretoken" value={session.csrf} />
        <input type="hidden" name="ui" value="classic" />
        <input type="hidden" name="path" value="/" />
        <button className="button quiet">{t("Back to the classic UI")}</button>
      </form>
      <Toasts />
    </main>
  );
}

export function LoginPage() {
  const { session } = useSession();
  const [params] = useSearchParams();
  const { data, error, reload } = useData<FormPayload>("/login/");
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/";
  if (session.user) return <Navigate to={next} replace />;
  return (
    <AccountPage title={t("Log in")}>
      {data?.form ? (
        <>
          <EntryForm
            form={data.form}
            path="/login/"
            submitLabel={t("Log in")}
            // Load everything again, for the language of the user.
            onSuccess={() => loadPage(next)}
          />
          <Link to="/reset/">{t("Forgot your password?")}</Link>
        </>
      ) : (
        <PageState error={error} reload={reload} />
      )}
    </AccountPage>
  );
}

export function PasswordResetPage() {
  const [sent, setSent] = useState(false);
  const { data, error, reload } = useData<FormPayload>("/reset/");
  if (sent) {
    return (
      <AccountPage title={t("Reset Email Sent")}>
        <p>
          {t(
            "We've emailed you instructions for setting your password, if an account exists with the email you entered. You should receive them shortly.",
          )}
        </p>
        <p>
          {t(
            "If you don't receive an email, please make sure you've entered the address you registered with, and check your spam folder.",
          )}
        </p>
        <Link to="/login/">{t("Log in")}</Link>
      </AccountPage>
    );
  }
  return (
    <AccountPage title={t("Forgot Password")}>
      <p>
        {t(
          "Enter your account email address in the form below. If the address is valid, you will receive instructions for resetting your password.",
        )}
      </p>
      {data?.form ? (
        <EntryForm
          form={data.form}
          path="/reset/"
          submitLabel={t("Reset Password")}
          onSuccess={() => setSent(true)}
        />
      ) : (
        <PageState error={error} reload={reload} />
      )}
      <Link to="/login/">{t("Log in")}</Link>
    </AccountPage>
  );
}

/** Opened from the link in the password reset email. */
export function PasswordResetConfirmPage() {
  const { pathname } = useLocation();
  const [done, setDone] = useState(false);
  const { data, error, reload } = useData<FormPayload>(pathname);
  if (done) {
    return (
      <AccountPage title={t("Password Reset Successfully!")}>
        <p>
          {t("Your password has been set. You may go ahead and log in now.")}
        </p>
        <Link className="button primary" to="/login/">
          {t("Log in")}
        </Link>
      </AccountPage>
    );
  }
  return (
    <AccountPage title={t("Password Reset")}>
      {!data ? (
        <PageState error={error} reload={reload} />
      ) : data.form ? (
        <>
          <p>{t("Enter your new password in each field below.")}</p>
          <EntryForm
            form={data.form}
            path={pathname}
            submitLabel={t("Reset Password")}
            onSuccess={() => setDone(true)}
          />
        </>
      ) : (
        <>
          <p>{t("This link is no longer valid.")}</p>
          <Link className="button primary" to="/reset/">
            {t("Reset Password")}
          </Link>
        </>
      )}
    </AccountPage>
  );
}
