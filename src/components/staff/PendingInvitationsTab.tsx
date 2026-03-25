import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckIcon from "@mui/icons-material/Check";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { resendInvitation, cancelInvitation } from "@/lib/api/invitations";
import { fetchPendingInvitations } from "@/lib/api/staff";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDistanceToNow } from "date-fns";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";

export function PendingInvitationsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancelConfirmation, setCancelConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: invitations, isLoading } = useQuery({
    queryKey: ["staff-invitations"],
    queryFn: () => fetchPendingInvitations(),
  });

  const resendMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const result = await resendInvitation(invitationId);
      if (!result.success) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff-invitations"] });
      toast({
        title: "Invitation Resent",
        description: "Expiry extended by 72 hours",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to resend invitation",
        variant: "destructive",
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
      queryClient.invalidateQueries({ queryKey: ["staff-invitations"] });
      toast({
        title: "Invitation Cancelled",
        description: "The invitation has been cancelled",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to cancel invitation",
        variant: "destructive",
      });
    },
  });

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "principal": return "destructive";
      case "admin": return "default";
      case "hod": return "secondary";
      case "finance": return "outline";
      case "exam_officer": return "outline";
      default: return "outline";
    }
  };

  const copyToClipboard = async (text: string, inviteId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(inviteId);
      toast({
        title: "Copied",
        description: "Temporary password copied to clipboard",
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch (_error) {
      toast({
        title: "Failed to copy",
        description: "Could not copy to clipboard",
        variant: "destructive",
      });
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
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Loading invitations...</Box>
          ) : !invitations || invitations.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
              <MailIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ color: 'text.secondary' }}>No pending invitations</Box>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Temp Password</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((invite) => {
                  const expiresAt = new Date(invite.expires_at);
                  const isExpired = expiresAt < new Date();

                  return (
                    <TableRow key={invite.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{invite.display_name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{invite.username}</TableCell>
                      <TableCell>
                        {user?.id === invite.invited_by ? (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <code sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', px: 1, py: 0.5, borderRadius: 1, fontFamily: 'monospace' }}>
                              {invite.temp_password || 'N/A'}
                            </code>
                            {invite.temp_password && (
                              <Button
                                variant="ghost"
                                size="sm"
                                sx={{ height: 24, width: 24, p: 0 }}
                                onClick={() => copyToClipboard(invite.temp_password!, invite.id)}
                                aria-label="Copy temporary password"
                              >
                                {copiedId === invite.id ? (
                                  <CheckIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                                ) : (
                                  <ContentCopyIcon sx={{ height: 12, width: 12 }} />
                                )}
                              </Button>
                            )}
                          </Box>
                        ) : (
                          <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Hidden</Box>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeColor(invite.role)}>
                          {invite.role.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          {invite.email && <div>{invite.email}</div>}
                          {invite.phone && <Box sx={{ color: 'text.secondary' }}>{invite.phone}</Box>}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box component="span" sx={{ color: isExpired ? 'error.main' : 'text.secondary' }}>
                            {isExpired
                              ? "Expired"
                              : formatDistanceToNow(expiresAt, { addSuffix: true })}
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {formatDistanceToNow(new Date(invite.created_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => resendMutation.mutate(invite.id)}
                            disabled={resendMutation.isPending}
                            aria-label="Resend invitation"
                          >
                            <RefreshIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setCancelConfirmation({ open: true, id: invite.id })}
                            disabled={cancelMutation.isPending}
                            aria-label="Cancel invitation"
                          >
                            <CancelIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={cancelConfirmation.open}
        onOpenChange={(open) => setCancelConfirmation({ open, id: cancelConfirmation.id })}
        title="Cancel Invitation"
        description="Are you sure you want to cancel this invitation?"
        confirmText="Cancel Invitation"
        cancelText="Keep"
        variant="destructive"
        onConfirm={() => {
          if (cancelConfirmation.id) {
            cancelMutation.mutate(cancelConfirmation.id);
          }
        }}
      />
    </>
  );
}
