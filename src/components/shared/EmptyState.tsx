import { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-10 sm:py-12 px-5 sm:px-4">
        <div className="flex h-20 w-20 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-muted">
          <Icon className="h-10 w-10 sm:h-10 sm:w-10 text-muted-foreground" />
        </div>
        <h3 className="mt-4 sm:mt-4 text-lg sm:text-lg font-semibold text-center">{title}</h3>
        <p className="mt-2 sm:mt-2 text-sm sm:text-sm text-muted-foreground text-center max-w-md px-2">
          {description}
        </p>
        {actionLabel && onAction && (
          <Button onClick={onAction} className="mt-6 sm:mt-6 w-full sm:w-auto min-h-[48px] sm:min-h-[40px] touch-manipulation">
            {actionLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
