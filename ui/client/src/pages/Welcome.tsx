import { Link } from "react-router";
import { Html, PageHeader, TypeIcon } from "../components/ui";
import { t } from "../i18n";
import { byPath } from "../resources";
import { useSession } from "../session";

export function WelcomePage() {
  const { can } = useSession();
  return (
    <div className="narrow welcome">
      <PageHeader title={t("Welcome to Baby Buddy!")} />
      <p className="lead">
        <Html
          html={t(
            "Learn about and predict baby's needs without (<em>as much</em>) guess work by using Baby Buddy to track —",
          )}
        />
      </p>
      <ul className="link-grid">
        {["changes", "feedings", "sleep", "tummy-time"].map((path) => (
          <li key={path}>
            <span>
              <TypeIcon type={byPath[path].model} />
              {t(byPath[path].title)}
            </span>
          </li>
        ))}
      </ul>
      <p>
        {t(
          "As the amount of entries grows, Baby Buddy will help parents and caregivers to identify small patterns in baby's habits using the dashboard and graphs. Baby Buddy is mobile-friendly and uses a dark theme to help weary moms and dads with 2AM feedings and changings. To get started, just click the button below to add your first (or second, third, etc.) child!",
        )}
      </p>
      {can("core.add_child") && (
        <Link className="button primary" to="/children/add/">
          {t("Add a Child")}
        </Link>
      )}
    </div>
  );
}
