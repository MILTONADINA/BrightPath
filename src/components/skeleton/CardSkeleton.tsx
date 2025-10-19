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
        <CardHeader className="pb-3 sm:pb-2">
          <Skeleton className="h-7 sm:h-6 w-40 sm:w-36 mb-3 sm:mb-2" />
          <Skeleton className="h-6 sm:h-5 w-60 sm:w-56" />
        </CardHeader>
      )}
      <CardContent className={showHeader ? "pt-0" : ""}>
        <div className="space-y-4 sm:space-y-3.5">
          {Array.from({ length: lines }).map((_, i) => (
            <Skeleton key={i} className="h-6 sm:h-5 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
