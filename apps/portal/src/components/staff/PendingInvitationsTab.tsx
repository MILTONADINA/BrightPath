/**
 * Staff invitations: read-only rows for actors without the capability, and
 * Revoke / Re-issue row actions for school-administrators and the operator
 * (deny by default). O-21-2 / DC-3: revocation and re-issue live on
 * feature 21's identity_invitations; the legacy plaintext-token resend and
 * cancel endpoints are server-denied and never called here. Re-issue =
 * revoke + a new invitation, targeting the reason_class contract.
 */
import { useRef } from 'react';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import MailIcon from '@mui/icons-material/Mail';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link as RouterLink, useInRouterContext } from 'react-router-dom';
import { fetchPendingInvitations } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import { InvitationActionDialog } from './invitation-actions/InvitationActionDialog';
import { InvitationRowActions } from './invitation-actions/InvitationRowActions';
import { InvitationStatusChip } from './invitation-actions/InvitationStatusChip';
import {
  canUseInvitationActions,
  invitationDisplayStatus,
} from './invitation-actions/invitation-actions-model';
import { useInvitationActions } from './invitation-actions/useInvitationActions';

/** The identity invitations page: the only issue/revoke surface. */
export const IDENTITY_INVITATIONS_PATH = '/identity/invitations';

export function PendingInvitationsTab() {
  const { hasRole } = useAuth();
  const inRouter = useInRouterContext();
  const canAct = canUseInvitationActions(hasRole);
  const { openAction, dialogProps, registerRow } = useInvitationActions();
  const invitationsQuery = useInfiniteQuery({
    queryKey: ['staff-invitations'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPendingInvitations(pageParam),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
  });
  const { isLoading, error, refetch } = invitationsQuery;
  const invitations = invitationsQuery.data?.pages.flatMap((page) => page.data);
  const openInvitationsRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);

  const getRoleChipProps = (role: string): { color: 'error' | 'primary' | 'secondary' | 'default'; variant: 'filled' | 'outlined' } => {
    switch (role) {
      case 'principal':
        return { color: 'error', variant: 'filled' };
      case 'admin':
        return { color: 'primary', variant: 'filled' };
      case 'hod':
        return { color: 'secondary', variant: 'filled' };
      default:
        return { color: 'default', variant: 'outlined' };
    }
  };

  const openInvitations = inRouter ? (
    <Button
      color="inherit"
      component={RouterLink}
      to={IDENTITY_INVITATIONS_PATH}
      sx={{ minHeight: 48 }}
      ref={openInvitationsRef as never}
    >
      Open invitations
    </Button>
  ) : (
    <Button
      color="inherit"
      href={IDENTITY_INVITATIONS_PATH}
      sx={{ minHeight: 48 }}
      ref={openInvitationsRef as never}
    >
      Open invitations
    </Button>
  );

  return (
    <>
      <Card component="section" aria-labelledby="pending-invitations-title">
        <CardHeader
          disableTypography
          title={
            <Typography id="pending-invitations-title" variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MailIcon sx={{ height: 20, width: 20 }} aria-hidden="true" />
              Pending Invitations
            </Typography>
          }
        />
        <CardContent>
          <Alert severity="info" role="status" sx={{ mb: 2 }} action={openInvitations}>
            Invitations are issued and revoked from the identity invitations page. Links
            listed here cannot be resent; issue a new invitation instead.
          </Alert>
          {isLoading ? (
            <Box role="status" sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              Loading invitations...
            </Box>
          ) : error ? (
            <Alert
              severity="error"
              role="alert"
              action={
                <Button color="inherit" sx={{ minHeight: 48 }} onClick={() => { void refetch(); }}>
                  Try again
                </Button>
              }
            >
              <AlertTitle>Failed to load pending invitations</AlertTitle>
              Check your connection and try again.
            </Alert>
          ) : !invitations || invitations.length === 0 ? (
            <Box
              sx={{
                textAlign: 'center',
                py: 6,
                borderRadius: 2,
                borderStyle: 'dashed',
                border: 2,
                borderColor: 'divider',
              }}
            >
              <MailIcon
                aria-hidden="true"
                sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }}
              />
              <Box component="p" sx={{ color: 'text.secondary' }}>
                No pending invitations
              </Box>
            </Box>
          ) : (
            <TableContainer>
            <Table aria-labelledby="pending-invitations-title">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Username</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Expires</TableCell>
                  <TableCell>Created</TableCell>
                  {canAct ? <TableCell align="right">Actions</TableCell> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {invitations.map((invite) => {
                  const expiresAt = new Date(invite.expires_at);
                  const isExpired = expiresAt < new Date();
                  return (
                    <TableRow
                      key={invite.id}
                      tabIndex={-1}
                      ref={registerRow(invite.id)}
                    >
                      <TableCell dir="auto" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{invite.display_name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {invite.username}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" {...getRoleChipProps(invite.role)} label={invite.role.replace('_', ' ')} />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          {invite.email && <div>{invite.email}</div>}
                          {invite.phone && (
                            <Box sx={{ color: 'text.secondary' }}>{invite.phone}</Box>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <InvitationStatusChip
                          status={invitationDisplayStatus(invite.status, invite.expires_at)}
                        />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AccessTimeIcon aria-hidden="true" sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box component="span" sx={{ color: isExpired ? 'error.main' : 'text.secondary' }}>
                            {isExpired
                              ? 'Expired'
                              : formatDistanceToNow(expiresAt, { addSuffix: true })}
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {formatDistanceToNow(new Date(invite.created_at), { addSuffix: true })}
                      </TableCell>
                      {canAct ? (
                        <TableCell align="right">
                          <InvitationRowActions
                            displayName={invite.display_name}
                            onAction={(mode) =>
                              openAction(mode, { id: invite.id, version: invite.version })
                            }
                          />
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </TableContainer>
          )}
          {invitationsQuery.hasNextPage ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2 }}>
              <Button
                variant="outlined"
                sx={{ minHeight: 48 }}
                onClick={() => void invitationsQuery.fetchNextPage()}
                disabled={invitationsQuery.isFetchingNextPage}
              >
                {invitationsQuery.isFetchingNextPage ? 'Loading...' : 'Load more'}
              </Button>
            </Box>
          ) : null}
        </CardContent>
      </Card>
      {canAct ? <InvitationActionDialog {...dialogProps} /> : null}
    </>
  );
}
