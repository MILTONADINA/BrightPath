import { ReactNode } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ResponsiveCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  headerAction?: ReactNode;
  className?: string;
}

/**
 * Responsive card component that:
 * - Adapts header layout for mobile
 * - Ensures proper spacing across screen sizes
 * - Stacks actions vertically on mobile
 */
export function ResponsiveCard({ 
  title, 
  description, 
  children, 
  headerAction,
  className 
}: ResponsiveCardProps) {
  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="space-y-2 sm:space-y-1">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-2">
          <div className="space-y-1 flex-1 min-w-0">
            <CardTitle className="text-lg sm:text-xl md:text-2xl truncate">
              {title}
            </CardTitle>
            {description && (
              <CardDescription className="text-xs sm:text-sm">
                {description}
              </CardDescription>
            )}
          </div>
          {headerAction && (
            <div className="flex flex-wrap gap-2 sm:flex-nowrap sm:shrink-0">
              {headerAction}
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {children}
      </CardContent>
    </Card>
  );
}
