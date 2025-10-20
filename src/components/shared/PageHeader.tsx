import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Home } from "lucide-react";
import { Link } from "react-router-dom";

interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <div className="space-y-5 sm:space-y-4 md:space-y-4">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumb>
          <BreadcrumbList className="flex-wrap">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/dashboard" className="touch-manipulation min-h-[44px] sm:min-h-0 flex items-center">
                  <Home className="h-5 w-5 sm:h-4.5 sm:w-4.5 md:h-4 md:w-4" />
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            {breadcrumbs.map((crumb, index) => (
              <div key={index} className="flex items-center gap-2 sm:gap-1.5 md:gap-2">
                <BreadcrumbSeparator className="text-sm sm:text-xs md:text-sm" />
                <BreadcrumbItem>
                  {crumb.href ? (
                    <BreadcrumbLink asChild>
                      <Link to={crumb.href} className="text-sm sm:text-xs md:text-sm touch-manipulation truncate max-w-[140px] sm:max-w-[120px] md:max-w-none min-h-[44px] sm:min-h-0 flex items-center">{crumb.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="text-sm sm:text-xs md:text-sm truncate max-w-[140px] sm:max-w-[120px] md:max-w-none">{crumb.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </div>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 sm:gap-4 md:gap-4">
        <div className="space-y-2 sm:space-y-1 md:space-y-1 min-w-0 flex-1">
          <h1 className="text-3xl sm:text-2xl md:text-3xl font-bold tracking-tight truncate">{title}</h1>
          {description && (
            <p className="text-base sm:text-sm md:text-base text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-3 sm:gap-2 md:gap-2 shrink-0">{actions}</div>}
      </div>
    </div>
  );
}