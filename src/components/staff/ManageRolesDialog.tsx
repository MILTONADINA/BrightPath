import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { USER_ROLES } from "@/lib/constants/roles";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

// Constants
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

interface ManageRolesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffId: string;
}

export function ManageRolesDialog({
  open,
  onOpenChange,
  staffId,
}: ManageRolesDialogProps) {
  const queryClient = useQueryClient();
  const [pendingRoles, setPendingRoles] = useState<string[] | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Fetch current roles
  const { data: currentRoles, isLoading, isError, error } = useQuery({
    queryKey: ["staff-roles", staffId],
    queryFn: async () => {
      const response = await backendApi.get(`/user-roles/${staffId}`);
      return (response.data || []).map((r: { role: string }) => r.role) as string[];
    },
    enabled: open && !!staffId,
    staleTime: QUERY_STALE_TIME,
  });

  // Selected roles (pending or current)
  const selectedRoles = useMemo(() => {
    return pendingRoles ?? currentRoles ?? [];
  }, [pendingRoles, currentRoles]);

  // Update roles mutation
  const updateRolesMutation = useMutation({
    mutationFn: async (roles: string[]) => {
      await backendApi.put(`/user-roles/${staffId}`, { roles });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff-roles", staffId] });
      toast.success("Roles updated successfully");
      setPendingRoles(null);
      setHasChanges(false);
      onOpenChange(false);
    },
    onError: (err: unknown) => {
      console.error("Error updating roles:", err);
      const message = err instanceof Error ? err.message : "Failed to update roles";
      toast.error(message);
    },
  });

  // Handle role toggle (batch changes locally)
  const handleToggleRole = useCallback((role: string, checked: boolean) => {
    const currentSelected = pendingRoles ?? currentRoles ?? [];
    const newRoles = checked
      ? [...currentSelected, role]
      : currentSelected.filter((r) => r !== role);
    
    setPendingRoles(newRoles);
    setHasChanges(true);
  }, [pendingRoles, currentRoles]);

  // Save changes
  const handleSave = useCallback(() => {
    if (pendingRoles) {
      updateRolesMutation.mutate(pendingRoles);
    }
  }, [pendingRoles, updateRolesMutation]);

  // Cancel and reset
  const handleCancel = useCallback(() => {
    setPendingRoles(null);
    setHasChanges(false);
    onOpenChange(false);
  }, [onOpenChange]);

  // Reset pending when dialog opens
  const handleOpenChange = useCallback((newOpen: boolean) => {
    if (newOpen) {
      setPendingRoles(null);
      setHasChanges(false);
    }
    onOpenChange(newOpen);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage Staff Roles</DialogTitle>
          <DialogDescription>
            Assign or remove roles for this staff member. Click Save to apply changes.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={`skeleton-${i}`} className="h-10 w-full" />
            ))}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <ErrorOutlineIcon className="h-4 w-4" />
            <AlertDescription>
              Failed to load roles: {error instanceof Error ? error.message : "Unknown error"}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            {USER_ROLES.map((role) => (
              <div key={role.value} className="flex items-center space-x-2">
                <Checkbox
                  id={`role-${role.value}`}
                  checked={selectedRoles.includes(role.value)}
                  onCheckedChange={(checked) =>
                    handleToggleRole(role.value, checked as boolean)
                  }
                  disabled={updateRolesMutation.isPending}
                  aria-describedby={`role-desc-${role.value}`}
                />
                <Label
                  htmlFor={`role-${role.value}`}
                  className="cursor-pointer font-normal"
                >
                  {role.label}
                </Label>
              </div>
            ))}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button 
            variant="outline" 
            onClick={handleCancel}
            disabled={updateRolesMutation.isPending}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSave}
            disabled={!hasChanges || updateRolesMutation.isPending}
          >
            {updateRolesMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
