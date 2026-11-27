import { Button } from "@/components/ui/button";
import React from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";

import { Card, CardContent } from "@/components/ui/card";

interface EmptyStateProps {
  icon?: React.ElementType;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
  /** Merged onto the outer Card after the dashed-border default. */
  sx?: SxProps<Theme>;
}

export const EmptyState = React.memo(function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  className = "",
  sx,
}: EmptyStateProps) {
  return (
    <Card className={className} sx={[{ borderStyle: 'dashed' }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6, px: 3, textAlign: 'center' }}>
          {Icon && (
            <Box sx={{ mb: 2, borderRadius: '50%', bgcolor: 'action.hover', p: 1.5 }}>
              <Icon sx={{ height: '2rem', width: '2rem', color: 'text.secondary' }} aria-hidden="true" />
            </Box>
          )}

          <Typography variant="h6" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>{title}</Typography>

          {description && (
            <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 3, maxWidth: '28rem' }}>
              {description}
            </Typography>
          )}

          {(actionLabel || secondaryActionLabel) && (
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5 }}>
              {actionLabel && onAction && (
                <Button onClick={onAction} size="sm">
                  {actionLabel}
                </Button>
              )}
              {secondaryActionLabel && onSecondaryAction && (
                <Button onClick={onSecondaryAction} variant="outline" size="sm">
                  {secondaryActionLabel}
                </Button>
              )}
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
});

// Preset empty states for common scenarios
export function NoDataEmptyState({
  resourceName,
  onAction,
  actionLabel,
}: {
  resourceName: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <EmptyState
      title={`No ${resourceName} found`}
      description={`Get started by adding your first ${resourceName.toLowerCase()}.`}
      actionLabel={actionLabel || `Add ${resourceName}`}
      onAction={onAction}
    />
  );
}

export function SearchEmptyState({
  searchQuery,
  onClear,
}: {
  searchQuery: string;
  onClear?: () => void;
}) {
  return (
    <EmptyState
      title="No results found"
      description={`No results match "${searchQuery}". Try adjusting your search.`}
      actionLabel="Clear search"
      onAction={onClear}
    />
  );
}

export function PermissionEmptyState({
  requiredRole,
  onUpgrade,
}: {
  requiredRole?: string;
  onUpgrade?: () => void;
}) {
  return (
    <EmptyState
      title="Access Restricted"
      description={
        requiredRole
          ? `This feature requires ${requiredRole} role.`
          : "You don't have permission to view this content."
      }
      actionLabel={onUpgrade ? "Upgrade Plan" : undefined}
      onAction={onUpgrade}
    />
  );
}
