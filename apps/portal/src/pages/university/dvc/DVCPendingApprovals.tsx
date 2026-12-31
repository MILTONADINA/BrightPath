import { useState } from 'react';
import Alert from '@mui/material/Alert';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import CircularProgress from '@mui/material/CircularProgress';
import Pagination from '@mui/material/Pagination';
import Box from '@mui/material/Box';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState } from '@/components/shared/ErrorState';
import { useDVCPending } from '@/hooks/useUniversity';
import { isRefusal } from './refusal';

export function DVCPendingAlert({
  research,
  theses,
  onSelect,
}: {
  research: number;
  theses: number;
  onSelect: (tab: 'research' | 'thesis') => void;
}) {
  const total = research + theses;
  if (total === 0) return null;
  return (
    <Card sx={{ bgcolor: 'warning.light', borderColor: 'warning.light' }}>
      <CardHeader sx={{ pb: 1 }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
          <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
          {total} Items Pending Approval
        </CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', gap: 1 }}>
        {research > 0 && <Button size="sm" variant="outline" onClick={() => onSelect('research')}>Review Research ({research})</Button>}
        {theses > 0 && <Button size="sm" variant="outline" onClick={() => onSelect('thesis')}>Review Theses ({theses})</Button>}
      </CardContent>
    </Card>
  );
}

export function DVCPendingQueue({ tenantId, kind, count }: { tenantId?: string; kind: 'research'; count: number }) {
  const [page, setPage] = useState(1);
  const query = useDVCPending(tenantId, kind, page, count > 0);
  if (count === 0) return null;
  if (query.isLoading) return <CircularProgress size={24} />;
  if (isRefusal(query.error)) return <Alert severity="info" sx={{ mb: 2 }}>You do not have permission to see the research approval queue.</Alert>;
  if (query.error) return <ErrorState error={query.error} title="Pending approval queue unavailable" retry={() => void query.refetch()} />;
  const result = query.data;
  return (
    <Card sx={{ mb: 2 }}>
      <CardHeader><CardTitle>Pending approval queue ({result?.meta.total ?? count})</CardTitle></CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {result?.items.map((item) => (
          <Box key={item.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Box><Box sx={{ fontWeight: 500 }}>{item.title}</Box>{item.students && <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>{item.students.first_name} {item.students.last_name}</Box>}</Box>
            <Badge variant="warning">{item.status.replace('_', ' ')}</Badge>
          </Box>
        ))}
        {result && result.meta.total > result.meta.limit && (
          <Pagination page={result.meta.page} count={Math.ceil(result.meta.total / result.meta.limit)} onChange={(_, next) => setPage(next)} sx={{ alignSelf: 'center', mt: 1 }} />
        )}
      </CardContent>
    </Card>
  );
}
