/**
 * User Invitations Management Page
 * For admins to create and manage username-based invitations
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InviteUserDialog } from "@/components/admin/InviteUserDialog";
import { listInvitations, resendInvitation, cancelInvitation } from "@/lib/auth/invitations";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Plus, Mail, Clock, CheckCircle, XCircle, RefreshCw, Ban } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function UserInvitations() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [resendingIds, setResendingIds] = useState<Set<string>>(new Set());
  const [cancellingIds, setCancellingIds] = useState<Set<string>>(new Set());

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
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to resend invitation",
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
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel invitation",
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

  const getStatusBadge = (status: string, expiresAt: string) => {
    const isExpired = new Date(expiresAt) < new Date();
    
    if (status === "accepted") {
      return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />Accepted</Badge>;
    }
    if (status === "cancelled") {
      return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Cancelled</Badge>;
    }
    if (isExpired) {
      return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />Expired</Badge>;
    }
    return <Badge variant="secondary"><Mail className="h-3 w-3 mr-1" />Pending</Badge>;
  };

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading invitations..." />;
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">User Invitations</h1>
          <p className="text-muted-foreground">
            Manage username-based invitations for staff and students
          </p>
        </div>
        <Button onClick={() => setShowInviteDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Invitation
        </Button>
      </div>

      <div className="grid gap-4">
        {invitations?.map((invitation: any) => (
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
                      Invitation Link: {window.location.origin}/accept-invite?token={invitation.invitation_token}
                    </p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResend(invitation.id)}
                      disabled={resendingIds.has(invitation.id)}
                    >
                      {resendingIds.has(invitation.id) ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Resending...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2" />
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
                          <Ban className="h-4 w-4 mr-2" />
                          Cancelling...
                        </>
                      ) : (
                        <>
                          <Ban className="h-4 w-4 mr-2" />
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
            <Mail className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No invitations yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first invitation to onboard users with username-based authentication
            </p>
            <Button onClick={() => setShowInviteDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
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
