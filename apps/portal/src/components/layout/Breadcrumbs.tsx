/**
 * Role-aware breadcrumbs for navigation context
 * Shows hierarchical path: Home / Finance / Invoices / INV-1234
 */

import Box from "@mui/material/Box";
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
    <Box component="nav" aria-label="Breadcrumb" sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 0.5 }, fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>
      <Box
        component={Link}
        to="/dashboard"
        sx={{ display: 'flex', alignItems: 'center', transition: 'color 150ms', color: 'inherit', textDecoration: 'none' }}
        aria-label="Home"
      >
        <HomeIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
      </Box>

      {breadcrumbs.slice(1).map((item) => (
        <Fragment key={item.label}>
          <ChevronRightIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
          {item.href ? (
            <Box
              component={Link}
              to={item.href}
              sx={{ display: 'flex', alignItems: 'center', transition: 'color 150ms', color: 'inherit', textDecoration: 'none' }}
            >
              {item.label}
            </Box>
          ) : (
            <Box component="span" sx={{ color: 'text.primary', fontWeight: 500 }}>{item.label}</Box>
          )}
        </Fragment>
      ))}
    </Box>
  );
}
