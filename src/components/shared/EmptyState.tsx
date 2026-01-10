import { Button } from "@/components/ui/button";
import React from "react";
import { SvgIconComponent } from "@mui/icons-material";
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
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  className = "",
}: EmptyStateProps) {
  return (
    <Card className={`border-dashed ${className}`}>
      <CardContent className="flex flex-col items-center justify-center py-12 px-6 text-center">
        {Icon && (
          <div className="mb-4 rounded-full bg-muted p-3">
            <Icon className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          </div>
        )}

        <h3 className="text-lg font-semibold mb-2">{title}</h3>

        {description && (
          <p className="text-sm text-muted-foreground mb-6 max-w-md">
            {description}
          </p>
        )}

        {(actionLabel || secondaryActionLabel) && (
          <div className="flex flex-col sm:flex-row gap-3">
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
          </div>
        )}
      </CardContent>
    </Card>
  );
}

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
