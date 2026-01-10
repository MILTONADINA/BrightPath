import { ReactNode } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface PageTemplateProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  showBack?: boolean;
  backUrl?: string;
  breadcrumbs?: Array<{ label: string; url?: string }>;
  className?: string;
}

export function PageTemplate({
  title,
  description,
  actions,
  children,
  showBack = false,
  backUrl,
  breadcrumbs,
  className = "",
}: PageTemplateProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (backUrl) {
      navigate(backUrl);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
          {breadcrumbs.map((crumb, index) => (
            <div key={crumb.label} className="flex items-center gap-2">
              {index > 0 && <span>/</span>}
              {crumb.url ? (
                <button
                  onClick={() => navigate(crumb.url!)}
                  className="hover:text-foreground transition-colors"
                >
                  {crumb.label}
                </button>
              ) : (
                <span className="text-foreground font-medium">{crumb.label}</span>
              )}
            </div>
          ))}
        </nav>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          {showBack && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              aria-label="Go back"
              className="shrink-0"
            >
              <ArrowBackIcon className="h-5 w-5" />
            </Button>
          )}

          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {title}
            </h1>
            {description && (
              <p className="text-base text-muted-foreground">
                {description}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex items-center gap-2 flex-wrap">
            {actions}
          </div>
        )}
      </div>

      <Separator />

      {/* Page Content */}
      <div className="space-y-6">
        {children}
      </div>
    </div>
  );
}

// Specialized page templates for common layouts
export function TabbedPageTemplate({
  title,
  description,
  actions,
  tabs,
  className = "",
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  tabs: ReactNode;
  className?: string;
}) {
  return (
    <PageTemplate
      title={title}
      description={description}
      actions={actions}
      className={className}
    >
      {tabs}
    </PageTemplate>
  );
}

export function ListPageTemplate({
  title,
  description,
  actions,
  filters,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  filters?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <PageTemplate
      title={title}
      description={description}
      actions={actions}
      className={className}
    >
      {filters && (
        <div className="flex flex-col sm:flex-row gap-3">
          {filters}
        </div>
      )}
      {children}
    </PageTemplate>
  );
}

export function DashboardPageTemplate({
  title,
  description,
  stats,
  charts,
  tables,
  className = "",
}: {
  title: string;
  description?: string;
  stats?: ReactNode;
  charts?: ReactNode;
  tables?: ReactNode;
  className?: string;
}) {
  return (
    <PageTemplate
      title={title}
      description={description}
      className={className}
    >
      {stats && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{stats}</div>}
      {charts && <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{charts}</div>}
      {tables && <div className="space-y-6">{tables}</div>}
    </PageTemplate>
  );
}

