import { Component, useEffect, type ReactNode } from "react";
import { Link } from "react-router";
import {
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Lock,
  SearchX,
  X,
} from "lucide-react";
import { t } from "../i18n";
import { icons } from "../resources";
import { useSession, type Loaded } from "../session";
import type { Tag } from "../types";

export function TypeIcon({ type, size = 20 }: { type: string; size?: number }) {
  const Icon = icons[type] ?? icons.statistics;
  return (
    <span className="type-icon" data-type={type} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}

export function Tags({ tags }: { tags: Tag[] }) {
  return (
    <span className="tags">
      {tags.map((tag) => (
        <span
          key={tag.name}
          className="tag"
          style={{ backgroundColor: tag.color, color: tag.text_color }}
        >
          {tag.name}
        </span>
      ))}
    </span>
  );
}

/** Show safe HTML from the server, which may hold links to other pages. */
export function Html({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  return (
    <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

export function useTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} | Baby Buddy` : "Baby Buddy";
  }, [title]);
}

export function PageHeader({
  title,
  back,
  children,
}: {
  title: ReactNode;
  back?: { path: string; label: string };
  children?: ReactNode;
}) {
  useTitle(typeof title === "string" ? title : undefined);
  return (
    <header className="page-header">
      <div>
        {back && (
          <Link className="back" to={back.path}>
            <ChevronLeft size={16} className="flip" aria-hidden="true" />
            {back.label}
          </Link>
        )}
        <h1>{title}</h1>
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

const ERRORS: Record<number, { icon: typeof Lock; text: string }> = {
  0: { icon: CloudOff, text: "Baby Buddy could not be reached." },
  403: { icon: Lock, text: "Permission Denied" },
  404: { icon: SearchX, text: "Page Not Found" },
};

/** Show the state of a page that is still loading or could not be loaded. */
export function PageState({ error, reload }: Partial<Loaded<unknown>>) {
  if (error === undefined) {
    return (
      <div className="state" role="status" aria-label={t("Loading")}>
        <span className="spinner" />
      </div>
    );
  }
  const { icon: Icon, text } = ERRORS[error] ?? {
    icon: CloudOff,
    text: "Something went wrong. Please try again.",
  };
  return (
    <div className="state">
      <Icon size={40} aria-hidden="true" />
      <p>{t(text)}</p>
      {error !== 403 && error !== 404 && (
        <button className="button" onClick={reload}>
          {t("Try again")}
        </button>
      )}
      <Link className="button quiet" to="/dashboard/">
        {t("Dashboard")}
      </Link>
    </div>
  );
}

/** Keeps the navigation usable when a page fails to render. */
export class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <PageState error={500} reload={async () => window.location.reload()} />
    ) : (
      this.props.children
    );
  }
}

export function Stepper({
  previous,
  next,
  children,
}: {
  previous?: ReactNode;
  next?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="stepper">
      <span>{previous}</span>
      {children}
      <span>{next}</span>
    </div>
  );
}

export const PreviousIcon = () => (
  <ChevronLeft className="flip" aria-hidden="true" />
);
export const NextIcon = () => (
  <ChevronRight className="flip" aria-hidden="true" />
);

export function Toasts() {
  const { toasts, dismiss } = useSession();
  return (
    <div className="toasts" role="status">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast" data-level={toast.level}>
          <span>{toast.text}</span>
          <button
            className="icon-button"
            onClick={() => dismiss(toast.id)}
            aria-label={t("Close")}
          >
            <X size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}
