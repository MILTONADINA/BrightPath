/**
 * Skeleton loader for card components
 * Prevents layout shift during data loading
 */

import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface CardSkeletonProps {
  showHeader?: boolean;
  lines?: number;
}

export function CardSkeleton({ showHeader = true, lines = 3 }: CardSkeletonProps) {
  return (
    <Card>
      {showHeader && (
        <CardHeader className="pb-4 sm:pb-2">
          <Skeleton className="h-8 sm:h-6 w-48 sm:w-36 mb-4 sm:mb-2" />
          <Skeleton className="h-7 sm:h-5 w-64 sm:w-56" />
        </CardHeader>
      )}
      <CardContent className={showHeader ? "pt-0" : ""}>
        <div className="space-y-5 sm:space-y-3.5">
          {Array.from({ length: lines }).map((_, i) => (
            <Skeleton key={`skeleton-${i}`} className="h-7 sm:h-5 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
