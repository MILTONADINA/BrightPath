/**
 * Request Principal Transfer Component
 * For school owners to request principal changes
 */

import { useState } from "react";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { TypedSupabaseClient } from "@/types/supabase-custom";
import { getCurrentUser } from "@/lib/services/authService";
import { useAuth } from "@/contexts/AuthContext";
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

  // Use typed client
  const typedSupabase = supabase as TypedSupabaseClient;

  // Get eligible staff members (admins and current teachers)
  const { data: eligibleUsers } = useQuery({
    queryKey: ["eligible-principals", profile?.tenant_id, schoolId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .eq("tenant_id", profile.tenant_id)
        .eq("school_id", schoolId)
        .neq("id", currentPrincipalId || "")
        .order("full_name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id && open,
  });

  const requestMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant found");

      const user = await getCurrentUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await typedSupabase
        .from("principal_transfer_requests")
        .insert({
          tenant_id: profile.tenant_id,
          school_id: schoolId,
          current_principal_id: currentPrincipalId || null,
          requested_principal_id: selectedUserId,
          requested_by: user.id,
          reason: reason.trim() || null,
          status: "pending",
        });

      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: "Transfer Request Submitted",
        description:
          "Your request has been sent to platform administrators for review.",
      });
      queryClient.invalidateQueries({
        queryKey: ["principal-transfer-requests"],
      });
      setOpen(false);
      setSelectedUserId("");
      setReason("");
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
          <ManageAccountsIcon className="h-4 w-4 mr-2" />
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

        <div className="space-y-4">
          <div>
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
          </div>

          <div>
            <Label htmlFor="reason">Reason (Optional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the reason for this transfer..."
              rows={3}
            />
          </div>
        </div>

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
