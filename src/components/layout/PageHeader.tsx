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
    <div className="space-y-4 pb-6">
      {showBreadcrumbs && <Breadcrumbs />}
      
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>

        {actions && (
          <div className="flex items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
