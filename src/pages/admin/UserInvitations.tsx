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
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InviteUserDialog } from "@/components/admin/InviteUserDialog";
import { listInvitations, resendInvitation, cancelInvitation } from "@/lib/auth/invitations";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatDistanceToNow, format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function UserInvitations() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [resendingIds, setResendingIds] = useState<Set<string>>(new Set());
  const [cancellingIds, setCancellingIds] = useState<Set<string>>(new Set());
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  const { data: invitations, isLoading, refetch } = useQuery({
    queryKey: ["invitations", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return await listInvitations(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  const handleResend = async (invitationId: string) => {
    setResendingIds(prev => new Set(prev).add(invitationId));
    try {
      const result = await resendInvitation(invitationId);
      if (result.success) {
        toast({
          title: "Invitation Resent",
          description: "The invitation has been resent with extended expiry",
        });
        refetch();
      } else {
        throw new Error(result.error);
      }
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to resend invitation",
        variant: "destructive",
      });
    } finally {
      setResendingIds(prev => {
        const next = new Set(prev);
        next.delete(invitationId);
        return next;
      });
    }
  };

  const handleCopyLink = (token: string) => {
    if (!token) return;
    const link = `${window.location.origin}/accept-invitation?token=${token}`;
    navigator.clipboard.writeText(link);
    toast({ title: "Success", description: "Invitation link copied to clipboard." });
  };

  const handleCancel = async (invitationId: string) => {
    setCancellingIds(prev => new Set(prev).add(invitationId));
    try {
      const result = await cancelInvitation(invitationId);
      if (result.success) {
        toast({
          title: "Invitation Cancelled",
          description: "The invitation has been cancelled",
        });
        refetch();
      } else {
        throw new Error(result.error);
      }
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to cancel invitation",
        variant: "destructive",
      });
    } finally {
      setCancellingIds(prev => {
        const next = new Set(prev);
        next.delete(invitationId);
        return next;
      });
    }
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
      return <Badge className="bg-green-500"><CheckCircleIcon className="h-3 w-3 mr-1" />Accepted</Badge>;
    }
    if (status === "cancelled") {
      return <Badge variant="destructive"><CancelIcon className="h-3 w-3 mr-1" />Cancelled</Badge>;
    }
    if (isExpired) {
      return <Badge variant="outline"><AccessTimeIcon className="h-3 w-3 mr-1" />Expired</Badge>;
    }
    return <Badge variant="secondary"><MailIcon className="h-3 w-3 mr-1" />Pending</Badge>;
  };

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading invitations..." />;
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">User Invitations</h1>
          <p className="text-muted-foreground mt-2">
            Create and manage username-based invitations for new users
          </p>
        </div>
        <Button onClick={() => setShowInviteDialog(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Create Invitation
        </Button>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Invitations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUpIcon className="h-4 w-4 text-primary" />
              <span className="text-2xl font-bold">{analytics.total}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AccessTimeIcon className="h-4 w-4 text-blue-500" />
              <span className="text-2xl font-bold">{analytics.pending}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Accepted</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="h-4 w-4 text-green-500" />
              <span className="text-2xl font-bold">{analytics.accepted}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Expired/Cancelled</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CloseIcon className="h-4 w-4 text-destructive" />
              <span className="text-2xl font-bold">{analytics.expired + analytics.cancelled}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4">
        {invitations?.map((invitation: unknown) => (
          <Card key={invitation.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-lg">
                    {invitation.username}
                  </CardTitle>
                  <CardDescription>
                    {invitation.display_name} • {invitation.role}
                  </CardDescription>
                </div>
                {getStatusBadge(invitation.status, invitation.expires_at)}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                {invitation.email && (
                  <div>
                    <span className="text-muted-foreground">Email:</span>
                    <p className="font-medium">{invitation.email}</p>
                  </div>
                )}
                {invitation.phone && (
                  <div>
                    <span className="text-muted-foreground">Phone:</span>
                    <p className="font-medium">{invitation.phone}</p>
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground">Created:</span>
                  <p className="font-medium">
                    {formatDistanceToNow(new Date(invitation.created_at), { addSuffix: true })}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Expires:</span>
                  <p className="font-medium">
                    {formatDistanceToNow(new Date(invitation.expires_at), { addSuffix: true })}
                  </p>
                </div>
                {invitation.accepted_at && (
                  <div>
                    <span className="text-muted-foreground">Accepted:</span>
                    <p className="font-medium">
                      {formatDistanceToNow(new Date(invitation.accepted_at), { addSuffix: true })}
                    </p>
                  </div>
                )}
              </div>
              {invitation.status === "pending" && new Date(invitation.expires_at) > new Date() && (
                <>
                  <div className="mt-4 p-3 bg-muted rounded-md">
                    <p className="text-sm font-mono break-all">
                      Invitation Link: {window.location.origin}/accept-invitation?token={invitation.invitation_token}
                    </p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopyLink(invitation.invitation_token)}
                    >
                      {copiedLink === invitation.invitation_token ? (
                        <CheckIcon className="h-4 w-4 mr-2" />
                      ) : (
                        <ContentCopyIcon className="h-4 w-4 mr-2" />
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
                          <RefreshIcon className="h-4 w-4 mr-2 animate-spin" />
                          Resending...
                        </>
                      ) : (
                        <>
                          <RefreshIcon className="h-4 w-4 mr-2" />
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
                          <BlockIcon className="h-4 w-4 mr-2" />
                          Cancelling...
                        </>
                      ) : (
                        <>
                          <BlockIcon className="h-4 w-4 mr-2" />
                          Cancel
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {invitations?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <MailIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No invitations yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first invitation to onboard users with username-based authentication
            </p>
            <Button onClick={() => setShowInviteDialog(true)}>
              <AddIcon className="h-4 w-4 mr-2" />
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
          refetch();
        }}
      />
    </div>
  );
}
