import { useState } from 'react';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CancelIcon from '@mui/icons-material/Cancel';
import MailIcon from '@mui/icons-material/Mail';
import RefreshIcon from '@mui/icons-material/Refresh';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/useToast';
import { resendInvitation, cancelInvitation } from '@/lib/api/invitations';
import { fetchPendingInvitations } from '@/lib/api/staff';
import { formatDistanceToNow } from 'date-fns';
import { IdentityConfirmDialog } from '@/components/identity/IdentityConfirmDialog';

export function PendingInvitationsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [cancelConfirmation, setCancelConfirmation] = useState<{
    open: boolean;
    id: string | null;
  }>({ open: false, id: null });

  const invitationsQuery = useInfiniteQuery({
    queryKey: ['staff-invitations'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPendingInvitations(pageParam),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
  });
  const { isLoading, error, refetch } = invitationsQuery;
  const invitations = invitationsQuery.data?.pages.flatMap((page) => page.data);

  const resendMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const result = await resendInvitation(invitationId);
      if (!result.success) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      toast({
        title: 'Invitation Resent',
        description: 'A new invitation link was sent. The previous link no longer works.',
      });
      void queryClient.invalidateQueries({ queryKey: ['staff-invitations'] });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Error',
        description:
          (error instanceof Error ? error.message : String(error)) || 'Failed to resend invitation',
        variant: 'destructive',
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const result = await cancelInvitation(invitationId);
      if (!result.success) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      toast({
        title: 'Invitation Cancelled',
        description: 'The invitation has been cancelled',
      });
      void queryClient.invalidateQueries({ queryKey: ['staff-invitations'] });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Error',
        description:
          (error instanceof Error ? error.message : String(error)) || 'Failed to cancel invitation',
        variant: 'destructive',
      });
    },
  });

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
                border: 2,
                borderStyle: 'dashed',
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
                  <TableCell>Expires</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {invitations.map((invite) => {
                  const expiresAt = new Date(invite.expires_at);
                  const isExpired = expiresAt < new Date();

                  return (
                    <TableRow key={invite.id}>
                      <TableCell dir="auto" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{invite.display_name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {invite.username}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" {...getRoleChipProps(invite.role)} label={invite.role.replace('_', ' ')} />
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
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AccessTimeIcon aria-hidden="true" sx={{ height: 16, width: 16, color: 'text.secondary' }} />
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
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <IconButton
                            onClick={() => resendMutation.mutate(invite.id)}
                            disabled={resendMutation.isPending}
                            aria-label={`Resend invitation to ${invite.display_name}`}
                            sx={{ width: 48, height: 48 }}
                          >
                            <RefreshIcon sx={{ height: 20, width: 20 }} />
                          </IconButton>
                          <IconButton
                            onClick={() => setCancelConfirmation({ open: true, id: invite.id })}
                            disabled={cancelMutation.isPending}
                            aria-label={`Cancel invitation to ${invite.display_name}`}
                            sx={{ width: 48, height: 48 }}
                          >
                            <CancelIcon sx={{ height: 20, width: 20 }} />
                          </IconButton>
                        </Box>
                      </TableCell>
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

      <IdentityConfirmDialog
        open={cancelConfirmation.open}
        onCancel={() => setCancelConfirmation({ open: false, id: cancelConfirmation.id })}
        title="Cancel Invitation"
        body="Are you sure you want to cancel this invitation?"
        confirmLabel="Cancel Invitation"
        cancelLabel="Keep"
        destructive
        onConfirm={() => {
          setCancelConfirmation({ open: false, id: cancelConfirmation.id });
          if (cancelConfirmation.id) {
            cancelMutation.mutate(cancelConfirmation.id);
          }
        }}
      />
    </>
  );
}
