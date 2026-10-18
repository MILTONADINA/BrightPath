/**
 * FormPage Component
 * Standardized form layout with breadcrumbs and consistent spacing
 */

import { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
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

export function FormPage({ title, description, breadcrumbs, onBack, backHref, actions, children, className }: FormPageProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) onBack();
    else if (backHref) void navigate(backHref); // navigate result is handled by the router
    else void navigate(-1); // navigate result is handled by the router
  };

  return (
    <Box sx={{ '& > * + *': { mt: { xs: 3, sm: 2.5 } } }} className={className}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, minWidth: 0 }}>
          {(onBack || backHref) && (
            <Button variant="outline" size="icon" onClick={handleBack} aria-label={COPY.actions.back} sx={{ flexShrink: 0, minHeight: '44px', minWidth: '44px', touchAction: 'manipulation' }}>
              <ArrowBackIcon sx={{ height: '1rem', width: '1rem' }} aria-hidden="true" />
            </Button>
          )}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            {breadcrumbs && breadcrumbs.length > 0 && (
              <Box component="nav" sx={{ mb: 1, fontSize: '0.875rem', color: 'text.secondary' }} aria-label="Breadcrumb">
                <Box component="ol" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {breadcrumbs.map((crumb, index) => (
                    <Box component="li" key={crumb.label} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {index > 0 && <span>/</span>}
                      {crumb.href ? (
                        <Box component="a" href={crumb.href} sx={{ '&:hover': { color: 'text.primary' }, transition: 'color 150ms' }}>
                          {crumb.label}
                        </Box>
                      ) : (
                        <span>{crumb.label}</span>
                      )}
                    </Box>
                  ))}
                </Box>
              </Box>
            )}
            <Typography variant="h4" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</Typography>
            {description && (
              <Typography sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', mt: { xs: 0.5, sm: 1 } }}>
                {description}
              </Typography>
            )}
          </Box>
        </Box>
        {actions && <Box sx={{ flexShrink: 0 }}>{actions}</Box>}
      </Box>

      {/* Content */}
      <Box>{children}</Box>
    </Box>
  );
}
