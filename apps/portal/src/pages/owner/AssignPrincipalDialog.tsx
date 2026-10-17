import Box from "@mui/material/Box";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import type { SchoolWithPrincipal, AvailablePrincipal } from "@/lib/api/owner";

interface AssignPrincipalDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  selectedSchool: SchoolWithPrincipal | null;
  availableUsers: AvailablePrincipal[] | undefined;
  selectedUserId: string;
  setSelectedUserId: (id: string) => void;
  inviteEmail: string;
  setInviteEmail: (email: string) => void;
  inviteName: string;
  setInviteName: (name: string) => void;
  onAssignPrincipal: () => void;
  onInvitePrincipal: () => void;
  assignPending: boolean;
  invitePending: boolean;
  candidatesLoading?: boolean;
  candidatesError?: unknown;
  onRetryCandidates?: () => void;
}

export function AssignPrincipalDialog({
  isOpen,
  onOpenChange,
  selectedSchool,
  availableUsers,
  selectedUserId,
  setSelectedUserId,
  inviteEmail,
  setInviteEmail,
  inviteName,
  setInviteName,
  onAssignPrincipal,
  onInvitePrincipal,
  assignPending,
  invitePending,
  candidatesLoading = false,
  candidatesError,
  onRetryCandidates,
}: AssignPrincipalDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '48rem' }}>
        <DialogHeader>
          <DialogTitle>
            {selectedSchool?.principal_id ? "Change Principal" : "Assign Principal"}
          </DialogTitle>
          <DialogDescription>
            {selectedSchool?.principal_id
              ? `Replace the current principal for ${selectedSchool.name}`
              : `Assign a principal to ${selectedSchool?.name}`}
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Current Principal Info */}
          {selectedSchool?.principal_id && (
            <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Current Principal:</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>{selectedSchool.principal_name}</Box>
              {selectedSchool.principal_email && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{selectedSchool.principal_email}</Box>
              )}
            </Box>
          )}

          {/* Assign Existing User */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Label>Select Existing Staff Member</Label>
              {candidatesLoading ? (
                <LoadingSpinner />
              ) : candidatesError ? (
                <ErrorState error={candidatesError} retry={onRetryCandidates} />
              ) : (
              <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a staff member..." />
                </SelectTrigger>
                <SelectContent>
                  {availableUsers?.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                        <Box component="span">{user.full_name}</Box>
                        <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{user.email}</Box>
                      </Box>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              )}
            </Box>

            {selectedUserId && (
              <Button
                onClick={onAssignPrincipal}
                disabled={assignPending}
                sx={{ width: '100%' }}
              >
                {assignPending ? "Assigning..." : "Assign Principal"}
              </Button>
            )}
          </Box>

          <Box sx={{ position: 'relative' }}>
            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
              <Box component="span" sx={{ width: '100%', borderTop: 1, borderColor: 'divider' }} />
            </Box>
            <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.75rem', textTransform: 'uppercase' }}>
              <Box component="span" sx={{ bgcolor: 'background.paper', px: 1, color: 'text.secondary' }}>Or</Box>
            </Box>
          </Box>

          {/* Invite New Principal */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Label>Invite New Principal</Label>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 2 }}>
                Send an invitation to a new user to become principal
              </Box>
            </Box>
            <Box>
              <Label htmlFor="invite-name">Full Name *</Label>
              <Input
                id="invite-name"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="John Doe"
              />
            </Box>
            <Box>
              <Label htmlFor="invite-email">Email Address *</Label>
              <Input
                id="invite-email"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="principal@school.edu"
              />
            </Box>
            <Button
              variant="outline"
              onClick={onInvitePrincipal}
              disabled={!inviteEmail || !inviteName || invitePending}
              sx={{ width: '100%' }}
            >
              {invitePending ? "Sending..." : "Send Invitation"}
            </Button>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
