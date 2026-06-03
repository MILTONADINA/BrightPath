/**
 * Skeleton loader for form components
 * Prevents layout shift during form initialization
 */

import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Box } from "@mui/material";

interface FormSkeletonProps {
  fields?: number;
  showTitle?: boolean;
}

export function FormSkeleton({ fields = 5, showTitle = true }: FormSkeletonProps) {
  return (
    <Card>
      {showTitle && (
        <CardHeader>
          <Skeleton sx={{ height: { sm: 24 }, width: { sm: 192 } }} />
        </CardHeader>
      )}
      <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
        {Array.from({ length: fields }).map((_, i) => (
          <Box key={i} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
            <Skeleton sx={{ height: { sm: 16 }, width: { sm: 96 } }} />
            <Skeleton sx={{ height: { sm: 40 }, width: '100%' }} />
          </Box>
        ))}
        <Box sx={{ display: 'flex', gap: { sm: 1.5 }, pt: { sm: 2 } }}>
          <Skeleton sx={{ height: { sm: 40 }, width: { sm: 96 } }} />
          <Skeleton sx={{ height: { sm: 40 }, width: { sm: 80 } }} />
        </Box>
      </CardContent>
    </Card>
  );
}
