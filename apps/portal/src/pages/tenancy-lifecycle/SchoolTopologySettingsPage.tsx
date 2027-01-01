import SchoolGroupDialog from './SchoolGroupDialog';
import { withStepUp } from '@/lib/web-session/step-up-broker';
/**
 * School settings: group/school topology with the school create, rename,
 * archive and move dialogs and the staff transfer form (feature 36 US-36.4,
 * FR-013, FR-014, FR-015, FR-016, FR-017). Desktop-first, online-only. Every
 * operation is deny-by-default on the server (LB-04, OWNER-GRANT-001): a
 * caller without the grant sees the neutral denied state and nothing else.
 */
import { useState } from 'react';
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
import SchoolCreateDialog from './organization/SchoolCreateDialog';
import SchoolRenameDialog from './organization/SchoolRenameDialog';
import SchoolArchiveDialog from './organization/SchoolArchiveDialog';
import { useOnline } from './organization/organization-screen-shared';
import OwnerStepUpGate from './organization/OwnerStepUpGate';
import { useStepUp } from '@/components/web-session/useStepUp';
import { isBffSessionMode } from '@/lib/web-session/session-mode';
import {
  DENIED_COPY,
  OFFLINE_COPY,
  isDenied,
  isGroupRoot,
  refusalMessage,
  type TopologyNode,
  type TopologyPage,
} from './lifecycle-screen-shared';

export default function SchoolTopologySettingsPage() {
  return (
    <OwnerStepUpGate>
      <SchoolTopologySettings />
    </OwnerStepUpGate>
  );
}

function SchoolTopologySettings() {
  const online = useOnline();
  const { requestStepUp } = useStepUp();
  const [moving, setMoving] = useState<TopologyNode | null>(null);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<TopologyNode | null>(null);
  const [archiving, setArchiving] = useState<TopologyNode | null>(null);
  // Last name version this screen saw per school (the topology read carries none).
  const [nameVersions, setNameVersions] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const topology = useInfiniteQuery({
    queryKey: ['tenancy-lifecycle', 'school-topology'],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const response = await withStepUp('TENANT_LIFECYCLE', () => backendApi.get<TopologyPage>('/organization/school-topology', {
        params: { after: pageParam, limit: 100 },
      }));
      return response.data;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });

  const confirmAgain = async () => {
    if (await requestStepUp('TENANT_LIFECYCLE')) await topology.refetch();
  };

  const nodes = topology.data?.pages.flatMap((page) => page.items) ?? [];
  const groups = nodes.filter(isGroupRoot);
  // A provisioned tenant's one school has no parent group and is still a school.
  const leaves = nodes.filter((node) => !isGroupRoot(node));
  const groupName = (id: string | null) => groups.find((g) => g.id === id)?.name ?? 'Group';

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="h4" component="h1">
          Schools and groups
        </Typography>
        <SchoolGroupDialog onCreated={() => { setNotice('Group created.'); void topology.refetch(); }} />
        <Button
          variant="contained"
          disabled={!online || groups.length === 0}
          onClick={() => setCreating(true)}
        >
          Add school
        </Button>
      </Stack>
      {notice && (
        <Alert severity="success" role="status" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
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
        isDenied(topology.error) && isBffSessionMode() ? (
          // FR-009e: a lapsed step-up is answered as not granted; ask again.
          <Alert
            severity="info"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => void confirmAgain()}
              >
                Confirm identity
              </Button>
            }
          >
            Confirm it is you to manage your organization.
          </Alert>
        ) : isDenied(topology.error) ? (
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
                    <Stack direction="row" spacing={1}>
                      <Button size="small" disabled={!online} onClick={() => setRenaming(leaf)} aria-label={`Rename ${leaf.name}`}>
                        Rename
                      </Button>
                      <Button
                        variant="outlined"
                        size="small"
                        disabled={!online || groups.length < 2 || leaf.parent_organization_id === null}
                        onClick={() => setMoving(leaf)}
                        aria-label={`Move ${leaf.name}`}
                      >
                        Move
                      </Button>
                      <Button
                        size="small"
                        color="warning"
                        // The backend refuses to archive a standalone school.
                        disabled={!online || leaf.parent_organization_id === null}
                        onClick={() => setArchiving(leaf)}
                        aria-label={`Archive ${leaf.name}`}
                      >
                        Archive
                      </Button>
                    </Stack>
                  }
                >
                  <ListItemText
                    primary={leaf.name}
                    secondary={
                      <Chip
                        component="span"
                        size="small"
                        icon={<AccountTreeOutlined fontSize="small" />}
                        label={
                          leaf.parent_organization_id === null
                            ? 'Standalone school'
                            : `In ${groupName(leaf.parent_organization_id)}`
                        }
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
      <SchoolCreateDialog
        open={creating}
        groups={groups}
        onClose={() => setCreating(false)}
        onCreated={(creation) => {
          setCreating(false);
          setNotice(`${creation.display_name} was added.`);
          void topology.refetch();
        }}
      />
      {renaming && (
        <SchoolRenameDialog
          open
          school={renaming}
          baseVersion={nameVersions[renaming.id] ?? 0}
          onClose={() => setRenaming(null)}
          onRenamed={(version) => {
            setRenaming(null);
            setNameVersions((prev) => ({ ...prev, [version.organization_id]: version.version }));
            setNotice(`Renamed to ${version.display_name}.`);
            void topology.refetch();
          }}
        />
      )}
      {archiving && (
        <SchoolArchiveDialog
          open
          school={archiving}
          onClose={() => setArchiving(null)}
          onArchived={() => {
            setNotice(`${archiving.name} was archived. Its history is kept.`);
            setArchiving(null);
            void topology.refetch();
          }}
        />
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
