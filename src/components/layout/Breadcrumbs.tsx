/**
 * Role-aware breadcrumbs for navigation context
 * Shows hierarchical path: Home / Finance / Invoices / INV-1234
 */

import { Link, useLocation } from "react-router-dom";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import HomeIcon from "@mui/icons-material/Home";
import { Fragment } from "react";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items?: BreadcrumbItem[];
}

const routeToBreadcrumbs = (pathname: string): BreadcrumbItem[] => {
  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbs: BreadcrumbItem[] = [{ label: "Home", href: "/dashboard" }];

  let currentPath = "";
  segments.forEach((segment, index) => {
    currentPath += `/${segment}`;
    
    // Convert kebab-case to Title Case
    const label = segment
      .split("-")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");

    breadcrumbs.push({
      label,
      href: index === segments.length - 1 ? undefined : currentPath,
    });
  });

  return breadcrumbs;
};

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  const location = useLocation();
  const breadcrumbs = items || routeToBreadcrumbs(location.pathname);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center space-x-1.5 sm:space-x-1 text-base sm:text-sm text-muted-foreground">
      <Link
        to="/dashboard"
        className="flex items-center hover:text-foreground transition-colors touch-manipulation min-h-[44px] sm:min-h-0"
        aria-label="Home"
      >
        <HomeIcon className="h-5 w-5 sm:h-4 sm:w-4" />
      </Link>

      {breadcrumbs.slice(1).map((item) => (
        <Fragment key={item.label}>
          <ChevronRightIcon className="h-5 w-5 sm:h-4 sm:w-4" />
          {item.href ? (
            <Link
              to={item.href}
              className="hover:text-foreground transition-colors touch-manipulation min-h-[44px] sm:min-h-0 flex items-center"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
