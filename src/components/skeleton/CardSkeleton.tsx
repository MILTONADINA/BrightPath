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
        <CardHeader className="pb-2">
          <Skeleton className="h-6 sm:h-5 w-36 sm:w-32 mb-2" />
          <Skeleton className="h-5 sm:h-4 w-56 sm:w-48" />
        </CardHeader>
      )}
      <CardContent className={showHeader ? "pt-0" : ""}>
        <div className="space-y-3.5 sm:space-y-3">
          {Array.from({ length: lines }).map((_, i) => (
            <Skeleton key={i} className="h-5 sm:h-4 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
