import { Component, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import {
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Lock,
  SearchX,
  X,
} from "lucide-react";
import { config } from "../config";
import { t } from "../i18n";
import { icons } from "../resources";
import { useSession, type Loaded } from "../session";
import type { Tag } from "../types";

export function TypeIcon({ type, size = 20 }: { type: string; size?: number }) {
  const Icon = icons[type] ?? icons.statistics;
  return <Icon className="type-icon" size={size} aria-hidden="true" />;
}

export function Tags({ tags }: { tags: Tag[] }) {
  return (
    <span className="tags">
      {tags.map((tag) => (
        <span key={tag.name} className="tag">
          <Swatch color={tag.color} />
          {tag.name}
        </span>
      ))}
    </span>
  );
}

/** The color a person chose for a tag. */
export function Swatch({ color }: { color?: string }) {
  return <i className="swatch" style={{ backgroundColor: color }} />;
}

/** Show safe HTML from the server. Links in it open in this app. */
export function Html({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const navigate = useNavigate();
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={(event) => {
        const link = (event.target as Element).closest("a");
        if (link?.href.startsWith(location.origin + config.root)) {
          event.preventDefault();
          navigate(`/${link.pathname.slice(config.root.length)}`);
        }
      }}
    />
  );
}

/** Whether a media query matches. */
export function useMedia(query: string) {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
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
  title: string;
  back?: { path: string; label: string };
  children?: ReactNode;
}) {
  useTitle(title);
  return (
    <header className="page-header">
      {back && (
        <Link className="icon-button" to={back.path} aria-label={back.label}>
          <ChevronLeft className="flip" aria-hidden="true" />
        </Link>
      )}
      <h1>{title}</h1>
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
      <div className="skeleton" role="status" aria-label={t("Loading")}>
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} />
        ))}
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
      {children}
      <span>{previous}</span>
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
          {toast.actions?.map(({ label, run }) => (
            <button
              key={label}
              className="toast-action"
              onClick={() => {
                dismiss(toast.id);
                run();
              }}
            >
              {label}
            </button>
          ))}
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
