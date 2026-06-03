/**
 * Consistent page header with title, subtitle, and action area
 * Usage: <PageHeader title="Fees" subtitle="Track invoices and payments" actions={<Button>...</Button>} />
 */

import Box from "@mui/material/Box";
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2.5, sm: 2 }, pb: 3 }}>
      {showBreadcrumbs && <Breadcrumbs />}

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'flex-start' }, justifyContent: { sm: 'space-between' }, gap: { xs: 2.5, sm: 2 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 0.5 }, minWidth: 0, flex: 1 }}>
          <Box component="h1" sx={{ fontFamily: '"Fraunces", Georgia, "Times New Roman", serif', fontSize: { xs: '1.5rem', sm: '1.625rem', md: '1.875rem' }, fontWeight: 600, letterSpacing: '-0.014em', lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</Box>
          {subtitle && (
            <Box component="p" sx={{ fontSize: { xs: '1.125rem', sm: '0.875rem' }, color: 'text.secondary' }}>{subtitle}</Box>
          )}
        </Box>

        {actions && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, sm: 1 }, flexShrink: 0 }}>
            {actions}
          </Box>
        )}
      </Box>
    </Box>
  );
}
