import AccessTimeIcon from '@mui/icons-material/AccessTime';
import MailIcon from '@mui/icons-material/Mail';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchPendingInvitations } from '@/lib/api/staff';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDistanceToNow } from 'date-fns';
import { Box } from '@mui/material';
import { ErrorState } from '@/components/shared/ErrorState';
import { InvitationActionDialog } from './invitation-actions/InvitationActionDialog';
import { InvitationRowActions } from './invitation-actions/InvitationRowActions';
import { InvitationStatusChip } from './invitation-actions/InvitationStatusChip';
import {
  canUseInvitationActions,
  invitationDisplayStatus,
} from './invitation-actions/invitation-actions-model';
import {
  STAFF_INVITATIONS_QUERY_KEY,
  useInvitationActions,
} from './invitation-actions/useInvitationActions';

export function PendingInvitationsTab() {
  const { hasRole } = useAuth();
  // Feature 96: Revoke / Re-issue are absent without the capability (deny by
  // default); the server still decides every call.
  const canAct = canUseInvitationActions(hasRole);
  const actions = useInvitationActions();

  const invitationsQuery = useInfiniteQuery({
    queryKey: STAFF_INVITATIONS_QUERY_KEY,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPendingInvitations(pageParam),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
  });
  const { isLoading, error, refetch } = invitationsQuery;
  const invitations = invitationsQuery.data?.pages.flatMap((page) => page.data);

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'principal':
        return 'destructive';
      case 'admin':
        return 'default';
      case 'hod':
        return 'secondary';
      case 'finance':
        return 'outline';
      case 'exam_officer':
        return 'outline';
      default:
        return 'outline';
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MailIcon sx={{ height: 20, width: 20 }} />
            Pending Invitations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box ref={actions.fallbackRef} tabIndex={-1} sx={{ outline: 'none' }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              Loading invitations...
            </Box>
          ) : error ? (
            <ErrorState
              error={error}
              title="Failed to load pending invitations"
              retry={() => {
                void refetch();
              }}
            />
          ) : !invitations || invitations.length === 0 ? (
            <Box
              sx={{
                textAlign: 'center',
                py: 6,
                borderRadius: 2,
                border: 2,
                borderStyle: 'dashed',
                borderColor: 'divider',
              }}
            >
              <MailIcon
                sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }}
              />
              <Box component="p" sx={{ color: 'text.secondary' }}>
                No pending invitations
              </Box>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((invite) => {
                  const expiresAt = new Date(invite.expires_at);
                  const isExpired = expiresAt < new Date();
                  const status = invitationDisplayStatus(invite.status, invite.expires_at);
                  const actionable = canAct && status === 'pending' && Boolean(invite.version);

                  return (
                    <TableRow key={invite.id} ref={actions.registerRow(invite.id)} tabIndex={-1}>
                      <TableCell sx={{ fontWeight: 500 }}>{invite.display_name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {invite.username}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeColor(invite.role)}>
                          {invite.role.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Box
                          sx={{
                            fontSize: '0.875rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 0.5,
                          }}
                        >
                          {invite.email && <div>{invite.email}</div>}
                          {invite.phone && (
                            <Box sx={{ color: 'text.secondary' }}>{invite.phone}</Box>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <InvitationStatusChip status={status} />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box
                            component="span"
                            sx={{ color: isExpired ? 'error.main' : 'text.secondary' }}
                          >
                            {isExpired
                              ? 'Expired'
                              : formatDistanceToNow(expiresAt, { addSuffix: true })}
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {formatDistanceToNow(new Date(invite.created_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {actionable ? (
                          <InvitationRowActions
                            displayName={invite.display_name}
                            disabled={actions.dialogProps.pending}
                            onAction={(mode) =>
                              actions.openAction(mode, { id: invite.id, version: invite.version })
                            }
                          />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          </Box>
          {invitationsQuery.hasNextPage ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2 }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void invitationsQuery.fetchNextPage()}
                disabled={invitationsQuery.isFetchingNextPage}
              >
                {invitationsQuery.isFetchingNextPage ? 'Loading...' : 'Load more'}
              </Button>
            </Box>
          ) : null}
        </CardContent>
      </Card>

      <InvitationActionDialog {...actions.dialogProps} />
    </>
  );
}
