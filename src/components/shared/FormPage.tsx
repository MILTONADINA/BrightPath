/**
 * FormPage Component
 * Standardized form layout with breadcrumbs and consistent spacing
 */

import { ReactNode } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { COPY } from "@/lib/constants/copy";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface FormPageProps {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  onBack?: () => void;
  backHref?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function FormPage({
  title,
  description,
  breadcrumbs,
  onBack,
  backHref,
  actions,
  children,
  className,
}: FormPageProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (backHref) {
      navigate(backHref);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className={cn("space-y-6 sm:space-y-5", className)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          {(onBack || backHref) && (
            <Button
              variant="outline"
              size="icon"
              onClick={handleBack}
              aria-label={COPY.actions.back}
              className="shrink-0 min-h-[44px] min-w-[44px] touch-manipulation"
            >
              <ArrowBackIcon className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
          <div className="min-w-0 flex-1">
            {breadcrumbs && breadcrumbs.length > 0 && (
              <nav className="mb-2 text-sm text-muted-foreground" aria-label="Breadcrumb">
                <ol className="flex items-center gap-2">
                  {breadcrumbs.map((crumb, index) => (
                    <li key={crumb.label} className="flex items-center gap-2">
                      {index > 0 && <span>/</span>}
                      {crumb.href ? (
                        <a
                          href={crumb.href}
                          className="hover:text-foreground transition-colors"
                        >
                          {crumb.label}
                        </a>
                      ) : (
                        <span>{crumb.label}</span>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            )}
            <h1 className="text-3xl sm:text-2xl font-bold truncate">{title}</h1>
            {description && (
              <p className="text-base sm:text-sm text-muted-foreground mt-1 sm:mt-2">
                {description}
              </p>
            )}
          </div>
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>

      {/* Content */}
      <div>{children}</div>
    </div>
  );
}

