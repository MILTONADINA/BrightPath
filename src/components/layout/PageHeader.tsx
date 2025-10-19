/**
 * Consistent page header with title, subtitle, and action area
 * Usage: <PageHeader title="Fees" subtitle="Track invoices and payments" actions={<Button>...</Button>} />
 */

import { ReactNode } from "react";
import { Breadcrumbs } from "./Breadcrumbs";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  showBreadcrumbs?: boolean;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  showBreadcrumbs = true,
}: PageHeaderProps) {
  return (
    <div className="space-y-4 sm:space-y-4 pb-5 sm:pb-6">
      {showBreadcrumbs && <Breadcrumbs />}
      
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 sm:gap-4">
        <div className="space-y-2 sm:space-y-1 min-w-0 flex-1">
          <h1 className="text-2xl sm:text-2xl font-semibold tracking-tight truncate">{title}</h1>
          {subtitle && (
            <p className="text-base sm:text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>

        {actions && (
          <div className="flex items-center gap-3 sm:gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
