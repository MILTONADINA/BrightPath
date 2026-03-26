/**
 * Skeleton loader for card components
 * Prevents layout shift during data loading
 */

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Box } from "@mui/material";

interface CardSkeletonProps {
  showHeader?: boolean;
  lines?: number;
}

export const CardSkeleton = React.memo(function CardSkeleton({ showHeader = true, lines = 3 }: CardSkeletonProps) {
  return (
    <Card>
      {showHeader && (
        <CardHeader sx={{ pb: { sm: 1 } }}>
          <Skeleton sx={{ height: { sm: 24 }, width: { sm: 144 }, mb: { sm: 1 } }} />
          <Skeleton sx={{ height: { sm: 20 }, width: { sm: 224 } }} />
        </CardHeader>
      )}
      <CardContent sx={showHeader ? { pt: 0 } : undefined}>
        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.75 } }}>
          {Array.from({ length: lines }).map((_, i) => (
            <Skeleton key={`skeleton-${i}`} sx={{ height: { sm: 20 }, width: '100%' }} />
          ))}
        </Box>
      </CardContent>
    </Card>
  );
});
