import Box from '@mui/material/Box';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import SearchIcon from '@mui/icons-material/Search';
import { Badge } from '@/components/ui/badge';
import { useActivityPage } from '@/hooks/useActivityFeed';
import { useCursorPager } from '@/hooks/useCursorPager';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/shared/ErrorState';

const PAGE_SIZE = 50;

export function AuditLog() {
  const [searchTerm, setSearchTerm] = useState('');
  const pager = useCursorPager();
  const query = useActivityPage({ limit: PAGE_SIZE, after: pager.after, search: searchTerm });
  const activities = query.data?.data ?? [];
  const meta = query.data?.meta;
  const resetPager = pager.reset;
  useEffect(() => resetPager(), [searchTerm, resetPager]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Log</CardTitle>
        <CardDescription>Track all system activities and changes</CardDescription>
        <Box sx={{ display: 'flex', gap: 1, pt: 2 }}>
          <Box sx={{ position: 'relative', flex: 1 }}>
            <SearchIcon
              sx={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                height: 16,
                width: 16,
                color: 'text.secondary',
              }}
            />
            <Input
              placeholder="Search activities..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '600px' }}>
          {query.isLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <Skeleton key={`skeleton-${i}`} sx={{ height: 80, width: '100%' }} />
              ))}
            </Box>
          ) : query.error ? (
            <ErrorState
              error={query.error}
              title="Audit log unavailable"
              message="Activities could not be loaded. Retry before treating this register as empty."
              retry={() => {
                void query.refetch();
              }}
            />
          ) : activities.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                {searchTerm ? 'No matching activities' : 'No activities recorded'}
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {activities.map((activity) => (
                <Box
                  key={activity.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 1.5,
                    p: 2,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 2,
                    '&:hover': { bgcolor: 'action.hover' },
                    transition: 'all 0.2s',
                  }}
                >
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>
                        {activity.profiles?.full_name || 'System'}
                      </Box>
                      <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                        {activity.entity_type}
                      </Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {activity.metadata?.description || activity.action}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(activity.created_at ?? new Date()), {
                        addSuffix: true,
                      })}
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </ScrollArea>
        {!query.isLoading && !query.error && meta && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              pt: 2,
              gap: 2,
            }}
          >
            <Box component="p" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
              Showing {activities.length} matching entries
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outline"
                disabled={!pager.canGoBack}
                onClick={pager.previous}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={!meta.hasMore}
                onClick={() => pager.next(meta.nextCursor)}
              >
                Next
              </Button>
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
