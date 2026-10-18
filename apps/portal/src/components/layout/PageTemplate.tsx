import Box from "@mui/material/Box";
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
      void navigate(backUrl); // void: navigate does not reject
    } else {
      void navigate(-1); // void: navigate does not reject
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }} className={className}>
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Box component="nav" aria-label="Breadcrumb" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
          {breadcrumbs.map((crumb, index) => (
            <Box key={crumb.label} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {index > 0 && <Box component="span">/</Box>}
              {crumb.url ? (
                <Box
                  component="button"
                  onClick={() => { void navigate(crumb.url!); }}
                  sx={{ '&:hover': { color: 'text.primary' }, transition: 'color 0.2s' }}
                >
                  {crumb.label}
                </Box>
              ) : (
                <Box component="span" sx={{ color: 'text.primary', fontWeight: 500 }}>{crumb.label}</Box>
              )}
            </Box>
          ))}
        </Box>
      )}

      {/* Page Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
          {showBack && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              aria-label="Go back"
              sx={{ flexShrink: 0 }}
            >
              <ArrowBackIcon sx={{ height: 20, width: 20 }} />
            </Button>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box component="h1" sx={{ fontSize: { xs: '1.5rem', sm: '1.875rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
              {title}
            </Box>
            {description && (
              <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary' }}>
                {description}
              </Box>
            )}
          </Box>
        </Box>

        {actions && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {actions}
          </Box>
        )}
      </Box>

      <Separator />

      {/* Page Content */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {children}
      </Box>
    </Box>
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
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5 }}>
          {filters}
        </Box>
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
      {stats && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2 }}>{stats}</Box>}
      {charts && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' }, gap: 3 }}>{charts}</Box>}
      {tables && <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{tables}</Box>}
    </PageTemplate>
  );
}
