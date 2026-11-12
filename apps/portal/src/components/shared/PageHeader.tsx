import React, { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import HomeIcon from "@mui/icons-material/Home";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Link } from "react-router-dom";

interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  actions?: ReactNode;
}

export const PageHeader = React.memo(function PageHeader({ title, description, breadcrumbs, actions }: PageHeaderProps) {
  return (
    <Box sx={{ '& > * + *': { mt: { xs: 2.5, sm: 2 } } }}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumb>
          <BreadcrumbList sx={{ flexWrap: 'wrap' }}>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Box component={Link} to="/dashboard" sx={{ display: 'flex', alignItems: 'center', minHeight: '44px', touchAction: 'manipulation' }}>
                  <HomeIcon sx={{ height: { xs: '1.25rem', sm: '1.125rem', md: '1rem' }, width: { xs: '1.25rem', sm: '1.125rem', md: '1rem' } }} />
                </Box>
              </BreadcrumbLink>
            </BreadcrumbItem>
            {breadcrumbs.map((crumb) => (
              <Box key={crumb.label} sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 0.75 } }}>
                <BreadcrumbSeparator sx={{ fontSize: { md: '0.875rem' } }} />
                <BreadcrumbItem>
                  {crumb.href ? (
                    <BreadcrumbLink asChild>
                      <Box component={Link} to={crumb.href} sx={{ fontSize: { md: '0.875rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: { xs: '120px', md: 'none' }, minHeight: '44px', display: 'flex', alignItems: 'center', touchAction: 'manipulation' }}>{crumb.label}</Box>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage sx={{ fontSize: { md: '0.875rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: { xs: '120px', md: 'none' } }}>{crumb.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </Box>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      )}

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { xs: 2.5, sm: 2 } }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="h3" component="h1" sx={{ fontSize: { xs: '1.5rem', sm: '1.625rem', md: '1.875rem' }, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</Typography>
          {description && (
            <Typography sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '1rem' }, color: 'text.secondary', mt: 0.5 }}>{description}</Typography>
          )}
        </Box>
        {actions && <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, flexShrink: 0 }}>{actions}</Box>}
      </Box>
    </Box>
  );
});
