/**
 * Skeleton loader for form components
 * Prevents layout shift during form initialization
 */

import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface FormSkeletonProps {
  fields?: number;
  showTitle?: boolean;
}

export function FormSkeleton({ fields = 5, showTitle = true }: FormSkeletonProps) {
  return (
    <Card>
      {showTitle && (
        <CardHeader>
          <Skeleton className="h-7 sm:h-6 w-56 sm:w-48" />
        </CardHeader>
      )}
      <CardContent className="space-y-7 sm:space-y-6">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-2.5 sm:space-y-2">
            <Skeleton className="h-5 sm:h-4 w-28 sm:w-24" />
            <Skeleton className="h-12 sm:h-10 w-full" />
          </div>
        ))}
        <div className="flex gap-3 sm:gap-3 pt-5 sm:pt-4">
          <Skeleton className="h-12 sm:h-10 w-28 sm:w-24" />
          <Skeleton className="h-12 sm:h-10 w-24 sm:w-20" />
        </div>
      </CardContent>
    </Card>
  );
}
