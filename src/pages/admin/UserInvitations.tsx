/**
 * User Invitations Management Page
 * For admins to create and manage username-based invitations
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import BlockIcon from "@mui/icons-material/Block";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InviteUserDialog } from "@/components/admin/InviteUserDialog";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/useToast";
import { useInvitations } from "@/hooks/useInvitations";
import Box from "@mui/material/Box";

export default function UserInvitations() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [resendingIds, setResendingIds] = useState<Set<string>>(new Set());
  const [cancellingIds, setCancellingIds] = useState<Set<string>>(new Set());
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  const { invitations, isLoading, resendInvitation, cancelInvitation } = useInvitations(profile?.tenant_id || undefined);

  const handleResend = (invitationId: string) => {
    setResendingIds(prev => new Set(prev).add(invitationId));
    resendInvitation(invitationId, {
      onSettled: () => {
        setResendingIds(prev => {
          const next = new Set(prev);
          next.delete(invitationId);
          return next;
        });
      }
    });
  };

  const handleCopyLink = (token: string) => {
    if (!token) return;
    const link = `${window.location.origin}/accept-invitation?token=${token}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(token);
    toast({ title: "Success", description: "Invitation link copied to clipboard." });
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const handleCancel = (invitationId: string) => {
    setCancellingIds(prev => new Set(prev).add(invitationId));
    cancelInvitation(invitationId, {
      onSettled: () => {
        setCancellingIds(prev => {
          const next = new Set(prev);
          next.delete(invitationId);
          return next;
        });
      }
    });
  };

  // Analytics calculations
  const analytics = useMemo(() => {
    if (!invitations) return { total: 0, pending: 0, accepted: 0, expired: 0, cancelled: 0 };

    return {
      total: invitations.length,
      pending: invitations.filter(i => i.status === 'pending' && new Date(i.expires_at) > new Date()).length,
      accepted: invitations.filter(i => i.status === 'accepted').length,
      expired: invitations.filter(i => i.status === 'pending' && new Date(i.expires_at) <= new Date()).length,
      cancelled: invitations.filter(i => i.status === 'cancelled').length,
    };
  }, [invitations]);

  const getStatusBadge = (status: string, expiresAt: string) => {
    const isExpired = new Date(expiresAt) < new Date();

    if (status === "accepted") {
      return <Badge sx={{ bgcolor: 'success.main' }}><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Accepted</Badge>;
    }
    if (status === "cancelled") {
      return <Badge variant="destructive"><CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Cancelled</Badge>;
    }
    if (status !== "accepted" && isExpired) {
      return <Badge variant="outline"><AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Expired</Badge>;
    }
    return <Badge variant="secondary"><MailIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Pending</Badge>;
  };

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading invitations..." />;
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>User Invitations</Box>
          <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>
            Create and manage username-based invitations for new users
          </Box>
        </div>
        <Button onClick={() => setShowInviteDialog(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Invitation
        </Button>
      </Box>

      {/* Analytics Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Invitations</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.total}</Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <AccessTimeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.pending}</Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Accepted</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.accepted}</Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Expired/Cancelled</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CloseIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.expired + analytics.cancelled}</Box>
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'grid', gap: 2 }}>
        {invitations?.map((invitation) => (
          <Card key={invitation.id}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <CardTitle sx={{ fontSize: '1.125rem' }}>
                    {invitation.username}
                  </CardTitle>
                  <CardDescription>
                    {invitation.display_name} • {invitation.role}
                  </CardDescription>
                </Box>
                {getStatusBadge(invitation.status, invitation.expires_at)}
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2, fontSize: '0.875rem' }}>
                {invitation.email && (
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Email:</Box>
                    <Box component="p" sx={{ fontWeight: 500 }}>{invitation.email}</Box>
                  </div>
                )}
                {invitation.phone && (
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Phone:</Box>
                    <Box component="p" sx={{ fontWeight: 500 }}>{invitation.phone}</Box>
                  </div>
                )}
                <div>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Created:</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatDistanceToNow(new Date(invitation.created_at), { addSuffix: true })}
                  </Box>
                </div>
                <div>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Expires:</Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {formatDistanceToNow(new Date(invitation.expires_at), { addSuffix: true })}
                  </Box>
                </div>
                {invitation.accepted_at && (
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Accepted:</Box>
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {formatDistanceToNow(new Date(invitation.accepted_at), { addSuffix: true })}
                    </Box>
                  </div>
                )}
              </Box>
              {invitation.status === "pending" && new Date(invitation.expires_at) > new Date() && (
                <>
                  <Box sx={{ mt: 2, p: 1.5, bgcolor: 'action.hover', borderRadius: '6px' }}>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                      Invitation Link: {window.location.origin}/accept-invitation?token={invitation.invitation_token}
                    </Box>
                  </Box>
                  <Box sx={{ mt: 1.5, display: 'flex', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopyLink(invitation.invitation_token)}
                    >
                      {copiedLink === invitation.invitation_token ? (
                        <CheckIcon sx={{ height: 16, width: 16, mr: 1 }} />
                      ) : (
                        <ContentCopyIcon sx={{ height: 16, width: 16, mr: 1 }} />
                      )}
                      {copiedLink === invitation.invitation_token ? "Copied!" : "Copy Link"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResend(invitation.id)}
                      disabled={resendingIds.has(invitation.id)}
                    >
                      {resendingIds.has(invitation.id) ? (
                        <>
                          <RefreshIcon sx={{ height: 16, width: 16, mr: 1, animation: 'spin 1s linear infinite' }} />
                          Resending...
                        </>
                      ) : (
                        <>
                          <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />
                          Resend
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleCancel(invitation.id)}
                      disabled={cancellingIds.has(invitation.id)}
                    >
                      {cancellingIds.has(invitation.id) ? (
                        <>
                          <BlockIcon sx={{ height: 16, width: 16, mr: 1 }} />
                          Cancelling...
                        </>
                      ) : (
                        <>
                          <BlockIcon sx={{ height: 16, width: 16, mr: 1 }} />
                          Cancel
                        </>
                      )}
                    </Button>
                  </Box>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </Box>

      {invitations?.length === 0 && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <MailIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'text.secondary' }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No invitations yet</Box>
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
              Create your first invitation to onboard users with username-based authentication
            </Box>
            <Button onClick={() => setShowInviteDialog(true)}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Create Invitation
            </Button>
          </CardContent>
        </Card>
      )}

      <InviteUserDialog
        open={showInviteDialog}
        onOpenChange={setShowInviteDialog}
        onSuccess={() => {
          setShowInviteDialog(false);
          // refetch is handled by hook invalidation
        }}
      />
    </Box>
  );
}
