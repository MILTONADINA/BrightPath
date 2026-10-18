/**
 * Request Principal Transfer Component
 * For school owners to request principal changes
 */

import { useState } from "react";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchEligiblePrincipals, requestPrincipalTransfer } from "@/lib/api/owner";
import { Box } from "@mui/material";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";

interface RequestPrincipalTransferProps {
  schoolId: string;
  currentPrincipalId?: string;
}

export function RequestPrincipalTransfer({
  schoolId,
  currentPrincipalId,
}: RequestPrincipalTransferProps) {
  const { toast } = useToast();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [reason, setReason] = useState("");

  const { data: eligibleUsers } = useQuery({
    queryKey: ["eligible-principals", profile?.tenant_id, schoolId],
    queryFn: () => fetchEligiblePrincipals(schoolId),
    enabled: !!profile?.tenant_id && open,
  });

  const requestMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant found");

      await requestPrincipalTransfer({
        schoolId,
        currentPrincipalId: currentPrincipalId || undefined,
        requestedPrincipalId: selectedUserId,
        reason: reason.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast({
        title: "Transfer Request Submitted",
        description:
          "Your request has been sent to platform administrators for review.",
      });
      setOpen(false);
      setSelectedUserId("");
      setReason("");
      return queryClient.invalidateQueries({
        queryKey: ["principal-transfer-requests"],
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!selectedUserId) {
      toast({
        title: "Error",
        description: "Please select a user",
        variant: "destructive",
      });
      return;
    }
    requestMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <ManageAccountsIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Request Principal Transfer
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Principal Transfer</DialogTitle>
          <DialogDescription>
            Submit a request to change the principal for this school. Platform
            administrators will review and approve.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box>
            <Label htmlFor="user-select">Select New Principal</Label>
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger id="user-select">
                <SelectValue placeholder="Choose a staff member" />
              </SelectTrigger>
              <SelectContent>
                {eligibleUsers?.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.full_name} - {user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box>
            <Label htmlFor="reason">Reason (Optional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the reason for this transfer..."
              rows={3}
            />
          </Box>
        </Box>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={requestMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={requestMutation.isPending || !selectedUserId}
          >
            {requestMutation.isPending ? "Submitting..." : "Submit Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
