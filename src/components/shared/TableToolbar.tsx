/**
 * TableToolbar Component
 * Consistent toolbar for tables with actions and filters
 */

import { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

interface TableToolbarProps {
  title?: string;
  search?: ReactNode;
  filters?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function TableToolbar({ title, search, filters, actions, className }: TableToolbarProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'flex-start', sm: 'center' },
        justifyContent: 'space-between',
        gap: { xs: 2, sm: 3 },
        p: { xs: 2, sm: 3 },
        borderBottom: 1,
        borderColor: 'divider',
      }}
      className={className}
    >
      {title && (
        <Typography variant="h6" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}>{title}</Typography>
      )}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: { xs: 1.5, sm: 2 }, flex: 1, justifyContent: { sm: 'flex-end' } }}>
        {search && <Box sx={{ width: { xs: '100%', sm: 'auto' } }}>{search}</Box>}
        {filters && <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{filters}</Box>}
        {actions && <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{actions}</Box>}
      </Box>
    </Box>
  );
}
