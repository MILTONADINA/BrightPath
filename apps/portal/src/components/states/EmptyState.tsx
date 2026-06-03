/**
 * Empty state with icon, message, and action
 * Shows when lists/tables have no data
 */

import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({
  icon,
  title,
  description,
  primaryAction,
  secondaryAction,
}: EmptyStateProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6, px: 2, textAlign: 'center' }}>
      <Box sx={{ mb: 2, color: 'text.secondary' }}>{icon}</Box>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>{title}</Box>
      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 3, maxWidth: 'md' }}>
        {description}
      </Box>
      <Box sx={{ display: 'flex', gap: 1.5 }}>
        {primaryAction && (
          <Button onClick={primaryAction.onClick}>
            {primaryAction.label}
          </Button>
        )}
        {secondaryAction && (
          <Button variant="outline" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        )}
      </Box>
    </Box>
  );
}
