/**
 * School settings: group/school topology with the school move dialog and the
 * staff transfer form (feature 36 US-36.4, FR-015, FR-017). Desktop-first,
 * online-only. Both operations are deny-by-default on the server (LB-04): a
 * caller without the grant sees the neutral denied state and nothing else.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import { useInfiniteQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import SchoolMoveDialog from './SchoolMoveDialog';
import StaffTransferForm from './StaffTransferForm';
import {
  DENIED_COPY,
  OFFLINE_COPY,
  isDenied,
  isGroupRoot,
  isLeafSchool,
  isOnline,
  refusalMessage,
  type TopologyNode,
  type TopologyPage,
} from './lifecycle-screen-shared';

function useOnline(): boolean {
  const [online, setOnline] = useState(isOnline);
  useEffect(() => {
    const update = () => setOnline(isOnline());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

export default function SchoolTopologySettingsPage() {
  const online = useOnline();
  const [moving, setMoving] = useState<TopologyNode | null>(null);
  const topology = useInfiniteQuery({
    queryKey: ['tenancy-lifecycle', 'school-topology'],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const response = await backendApi.get<TopologyPage>('/organization/school-topology', {
        params: { after: pageParam, limit: 100 },
      });
      return response.data;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });

  const nodes = topology.data?.pages.flatMap((page) => page.items) ?? [];
  const groups = nodes.filter(isGroupRoot);
  const leaves = nodes.filter(isLeafSchool);
  const groupName = (id: string | null) => groups.find((g) => g.id === id)?.name ?? 'Group';

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">
        Schools and groups
      </Typography>
      {!online && (
        <Alert severity="warning" role="status">
          {OFFLINE_COPY}
        </Alert>
      )}
      {topology.isLoading ? (
        <Stack spacing={1} aria-label="Loading schools">
          <Skeleton variant="rounded" height={48} />
          <Skeleton variant="rounded" height={48} />
          <Skeleton variant="rounded" height={48} />
        </Stack>
      ) : topology.isError ? (
        isDenied(topology.error) ? (
          <Alert severity="info">{DENIED_COPY}</Alert>
        ) : (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void topology.refetch()}>
                Try again
              </Button>
            }
          >
            {refusalMessage(topology.error)}
          </Alert>
        )
      ) : leaves.length === 0 ? (
        <Alert severity="info">No schools are available to manage here.</Alert>
      ) : (
        <>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
              Schools
            </Typography>
            <List aria-label="Schools by group">
              {leaves.map((leaf) => (
                <ListItem
                  key={leaf.id}
                  divider
                  secondaryAction={
                    <Button
                      variant="outlined"
                      size="small"
                      disabled={!online || groups.length < 2}
                      onClick={() => setMoving(leaf)}
                      aria-label={`Move ${leaf.name}`}
                    >
                      Move
                    </Button>
                  }
                >
                  <ListItemText
                    primary={leaf.name}
                    secondary={
                      <Chip
                        component="span"
                        size="small"
                        icon={<AccountTreeOutlined fontSize="small" />}
                        label={`In ${groupName(leaf.parent_organization_id)}`}
                        variant="outlined"
                      />
                    }
                    secondaryTypographyProps={{ component: 'span' }}
                  />
                </ListItem>
              ))}
            </List>
            {topology.hasNextPage && (
              <Button onClick={() => void topology.fetchNextPage()} disabled={topology.isFetchingNextPage}>
                Show more schools
              </Button>
            )}
          </Paper>
          <Divider />
          <Paper variant="outlined" sx={{ p: 2 }}>
            <StaffTransferForm nodes={nodes} />
          </Paper>
        </>
      )}
      {moving && (
        <SchoolMoveDialog
          open
          school={moving}
          groups={groups}
          onClose={() => setMoving(null)}
          onMoved={() => {
            setMoving(null);
            void topology.refetch();
          }}
        />
      )}
    </Box>
  );
}
