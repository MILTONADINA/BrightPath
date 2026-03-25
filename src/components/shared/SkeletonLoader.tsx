import Box from "@mui/material/Box";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function SkeletonLoader({ className = "" }: { className?: string }) {
  return (
    <Box sx={{ '& > * + *': { mt: 1 } }} className={className}>
      <Skeleton sx={{ height: 16, width: '100%' }} />
      <Skeleton sx={{ height: 16, width: '75%' }} />
    </Box>
  );
}

export function TableSkeletonLoader({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <Box sx={{ '& > * + *': { mt: 1.5 } }} role="status" aria-label="Loading table data">
      {/* Table header skeleton */}
      <Box sx={{ display: 'flex', gap: 2, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={`header-${i}`} sx={{ height: 16, flex: 1 }} />
        ))}
      </Box>

      {/* Table rows skeleton */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <Box key={`row-${rowIndex}`} sx={{ display: 'flex', gap: 2, py: 1.5 }}>
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton key={`col-${colIndex}`} sx={{ height: 16, flex: 1 }} />
          ))}
        </Box>
      ))}

      <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: '-1px', m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>Loading table data, please wait...</Box>
    </Box>
  );
}

export function CardSkeletonLoader() {
  return (
    <Card>
      <CardHeader>
        <Skeleton sx={{ height: 20, width: '33%' }} />
        <Skeleton sx={{ height: 16, width: '50%' }} />
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Skeleton sx={{ height: 16, width: '100%' }} />
        <Skeleton sx={{ height: 16, width: '83%' }} />
        <Skeleton sx={{ height: 16, width: '80%' }} />
      </CardContent>
    </Card>
  );
}

export function DashboardSkeletonLoader() {
  return (
    <Box sx={{ '& > * + *': { mt: 3 } }} role="status" aria-label="Loading dashboard">
      {/* Stats cards skeleton */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2, gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={`stat-${i}`}>
            <CardContent sx={{ pt: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Skeleton sx={{ height: 16, width: '50%' }} />
              <Skeleton sx={{ height: 32, width: '33%' }} />
              <Skeleton sx={{ height: 12, width: '75%' }} />
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Charts skeleton */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 3 }}>
        <CardSkeletonLoader />
        <CardSkeletonLoader />
      </Box>

      {/* Table skeleton */}
      <Card>
        <CardHeader>
          <Skeleton sx={{ height: 24, width: '25%' }} />
        </CardHeader>
        <CardContent>
          <TableSkeletonLoader rows={5} columns={4} />
        </CardContent>
      </Card>

      <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: '-1px', m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>Loading dashboard, please wait...</Box>
    </Box>
  );
}

export function FormSkeletonLoader({ fields = 4 }: { fields?: number }) {
  return (
    <Box sx={{ '& > * + *': { mt: 2 } }} role="status" aria-label="Loading form">
      {Array.from({ length: fields }).map((_, i) => (
        <Box key={`field-${i}`} sx={{ '& > * + *': { mt: 1 } }}>
          <Skeleton sx={{ height: 16, width: '25%' }} />
          <Skeleton sx={{ height: 40, width: '100%' }} />
        </Box>
      ))}

      <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
        <Skeleton sx={{ height: 40, width: 96 }} />
        <Skeleton sx={{ height: 40, width: 96 }} />
      </Box>

      <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: '-1px', m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>Loading form, please wait...</Box>
    </Box>
  );
}

export function ListSkeletonLoader({ items = 5 }: { items?: number }) {
  return (
    <Box sx={{ '& > * + *': { mt: 1.5 } }} role="status" aria-label="Loading list">
      {Array.from({ length: items }).map((_, i) => (
        <Box key={`item-${i}`} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
          <Skeleton sx={{ height: 48, width: 48, borderRadius: '50%' }} />
          <Box sx={{ flex: 1, '& > * + *': { mt: 1 } }}>
            <Skeleton sx={{ height: 16, width: '33%' }} />
            <Skeleton sx={{ height: 12, width: '50%' }} />
          </Box>
          <Skeleton sx={{ height: 32, width: 80 }} />
        </Box>
      ))}

      <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: '-1px', m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>Loading list, please wait...</Box>
    </Box>
  );
}

export function ChartSkeletonLoader() {
  return (
    <Card>
      <CardHeader>
        <Skeleton sx={{ height: 20, width: '33%' }} />
        <Skeleton sx={{ height: 16, width: '50%' }} />
      </CardHeader>
      <CardContent>
        <Box sx={{ height: '300px', display: 'flex', alignItems: 'flex-end', gap: 1 }} role="status" aria-label="Loading chart">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={`bar-${i}`} sx={{ flex: 1 }} style={{ height: `${30 + Math.random() * 70}%` }} />
          ))}
        </Box>
        <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: '-1px', m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>Loading chart data, please wait...</Box>
      </CardContent>
    </Card>
  );
}
