import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";
import { Mail, Clock, XCircle, RefreshCw, Copy, Check } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { resendInvitation, cancelInvitation } from "@/lib/auth/invitations";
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

export function PendingInvitationsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancelConfirmation, setCancelConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: invitations, isLoading } = useQuery({
    queryKey: ["staff-invitations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_invitations_v2")
        .select("id, tenant_id, invited_by, username, display_name, email, phone, role, department_id, class_id, status, created_at, expires_at, accepted_at, tenant_note")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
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
    } catch (error) {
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
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Pending Invitations
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading invitations...</div>
          ) : !invitations || invitations.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <Mail className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No pending invitations</p>
            </div>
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((invite) => {
                  const expiresAt = new Date(invite.expires_at);
                  const isExpired = expiresAt < new Date();

                  return (
                    <TableRow key={invite.id}>
                      <TableCell className="font-medium">{invite.display_name}</TableCell>
                      <TableCell className="font-mono text-sm">{invite.username}</TableCell>
                      <TableCell>
                        {user?.id === invite.invited_by ? (
                          <div className="flex items-center gap-2">
                            <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                              {(invite as any).temp_password || 'N/A'}
                            </code>
                            {(invite as any).temp_password && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                                onClick={() => copyToClipboard((invite as any).temp_password, invite.id)}
                                aria-label="Copy temporary password"
                              >
                                {copiedId === invite.id ? (
                                  <Check className="h-3 w-3 text-green-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </Button>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">Hidden</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeColor(invite.role)}>
                          {invite.role.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm space-y-1">
                          {invite.email && <div>{invite.email}</div>}
                          {invite.phone && <div className="text-muted-foreground">{invite.phone}</div>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <span className={isExpired ? "text-destructive" : "text-muted-foreground"}>
                            {isExpired
                              ? "Expired"
                              : formatDistanceToNow(expiresAt, { addSuffix: true })}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDistanceToNow(new Date(invite.created_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => resendMutation.mutate(invite.id)}
                            disabled={resendMutation.isPending}
                            aria-label="Resend invitation"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setCancelConfirmation({ open: true, id: invite.id })}
                            disabled={cancelMutation.isPending}
                            aria-label="Cancel invitation"
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        </div>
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
