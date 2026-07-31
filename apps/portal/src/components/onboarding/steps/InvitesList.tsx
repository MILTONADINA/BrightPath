import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import InfoIcon from "@mui/icons-material/Info";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { USER_ROLES } from "@/lib/constants/roles";
import type { Invite } from "./hooks/useInviteManagement";

interface InvitesListProps {
  invites: Invite[];
  isSending: boolean;
  sentCount: number;
  sendError: string | null;
  onRemoveInvite: (id: string) => void;
  onSendInvites: () => void;
}

export function InvitesList({
  invites,
  isSending,
  sentCount,
  sendError,
  onRemoveInvite,
  onSendInvites,
}: InvitesListProps) {
  if (invites.length === 0) {
    return null;
  }

  const pendingCount = invites.filter((invite) => invite.status === "pending").length;
  const failedCount = invites.filter((invite) => invite.status === "failed").length;
  const hasActionableInvites = pendingCount + failedCount > 0;

  return (
    <>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sx={{ width: 50 }}></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invites.map((invite) => (
              <TableRow key={invite.id}>
                <TableCell sx={{ fontWeight: 500 }}>
                  {invite.email}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {USER_ROLES.find((r) => r.value === invite.role)
                      ?.label || invite.role}
                  </Badge>
                </TableCell>
                <TableCell>
                  {invite.status === "sent" && (
                    <Badge variant="default" data-testid="invite-status-sent">
                      <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                      Sent
                    </Badge>
                  )}
                  {invite.status === "failed" && (
                    <Badge variant="destructive" data-testid="invite-status-failed">
                      Failed
                    </Badge>
                  )}
                  {(invite.status === "pending" || !invite.status) && (
                    <Badge variant="secondary" data-testid="invite-status-pending">
                      Pending
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  {invite.status === "pending" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onRemoveInvite(invite.id)}
                      aria-label={`Remove invitation for ${invite.email}`}
                    >
                      <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>

      {sentCount > 0 && (
        <Alert>
          <CheckCircleIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Successfully provisioned and invited {sentCount} staff member{sentCount === 1 ? "" : "s"}.
          </AlertDescription>
        </Alert>
      )}

      {sendError && (
        <Alert variant="destructive" data-testid="send-error-alert">
          <InfoIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            {sendError}
          </AlertDescription>
        </Alert>
      )}

      {invites.some((inv) => inv.status === "failed") && (
        <Alert variant="destructive">
          <InfoIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Some invitations failed to send. Please check and retry.
          </AlertDescription>
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button
          onClick={onSendInvites}
          disabled={
            isSending ||
            !hasActionableInvites
          }
          data-testid="send-invitations-button"
        >
          {isSending ? (
            <>
              <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />
              Sending...
            </>
          ) : (
            <>
              <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {failedCount > 0 && pendingCount > 0
                ? "Send Pending & Retry Failed"
                : failedCount > 0
                  ? "Retry Failed Invites"
                  : "Send All Invites"}
            </>
          )}
        </Button>
      </Box>
    </>
  );
}
