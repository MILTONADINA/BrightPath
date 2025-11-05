/**
 * EmptyState Component
 * Consistent empty states with actions across the application
 */

import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { COPY } from "@/lib/constants/copy";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: "default" | "outline" | "ghost";
  };
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-12 sm:py-16 text-center",
        className
      )}
    >
      {icon && (
        <div className="mb-4 text-muted-foreground [&>svg]:h-12 [&>svg]:w-12 sm:[&>svg]:h-16 sm:[&>svg]:w-16">
          {icon}
        </div>
      )}
      <h3 className="text-xl sm:text-2xl font-semibold mb-2 sm:mb-3">
        {title}
      </h3>
      {description && (
        <p className="text-base sm:text-lg text-muted-foreground mb-6 sm:mb-8 max-w-md">
          {description}
        </p>
      )}
      {action && (
        <Button
          onClick={action.onClick}
          variant={action.variant || "default"}
          className="min-h-[44px] touch-manipulation"
        >
          {action.label}
        </Button>
      )}
    </div>
  );
}
