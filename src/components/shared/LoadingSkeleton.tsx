import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function StatCardSkeleton() {
  return (
    <Card sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
      <CardHeader sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Skeleton sx={{ height: 16, width: 96 }} />
          <Skeleton sx={{ height: 40, width: 40, borderRadius: 2 }} />
        </Box>
      </CardHeader>
      <CardContent>
        <Skeleton sx={{ height: 32, width: 80, mb: 1 }} />
        <Skeleton sx={{ height: 12, width: 128 }} />
      </CardContent>
    </Card>
  );
}

export function TableRowSkeleton({ columns = 5 }: { columns?: number }) {
  return (
    <Box sx={{  display: 'flex', gap: 2, alignItems: 'center', p: 2, borderBottom: 1, borderColor: 'divider' ,  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'  }}>
      {Array.from({ length: columns }).map((_, i) => (
        <Skeleton key={`col-${i}`} sx={{ height: 16, flex: 1 }} />
      ))}
    </Box>
  );
}

export function CardSkeleton() {
  return (
    <Card sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
      <CardHeader>
        <Skeleton sx={{ height: 24, width: 192, mb: 1 }} />
        <Skeleton sx={{ height: 16, width: '100%' }} />
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Skeleton sx={{ height: 16, width: '100%' }} />
        <Skeleton sx={{ height: 16, width: '75%' }} />
        <Skeleton sx={{ height: 16, width: '83%' }} />
      </CardContent>
    </Card>
  );
}

export function FormSkeleton() {
  return (
    <Box sx={{  display: 'flex', flexDirection: 'column', gap: 2 ,  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'  }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Box key={`field-${i}`} sx={{ '& > * + *': { mt: 1 } }}>
          <Skeleton sx={{ height: 16, width: 96 }} />
          <Skeleton sx={{ height: 40, width: '100%' }} />
        </Box>
      ))}
      <Skeleton sx={{ height: 40, width: 128 }} />
    </Box>
  );
}
