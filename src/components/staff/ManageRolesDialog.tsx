import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { USER_ROLES } from "@/lib/constants/roles";

interface ManageRolesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffId: string;
}

// Use canonical USER_ROLES from roles.ts

export function ManageRolesDialog({
  open,
  onOpenChange,
  staffId,
}: ManageRolesDialogProps) {
  const queryClient = useQueryClient();

  const { data: currentRoles, isLoading } = useQuery({
    queryKey: ["staff-roles", staffId],
    queryFn: async () => {
      const response = await backendApi.get(`/user-roles/${staffId}`);
      return (response.data || []).map((r: { role: string }) => r.role);
    },
    enabled: open && !!staffId,
  });

  const updateRolesMutation = useMutation({
    mutationFn: async (roles: string[]) => {
      // Use backend API to update roles (handles delete + insert atomically)
      await backendApi.put(`/user-roles/${staffId}`, { roles });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff-roles", staffId] });
      toast.success("Roles updated successfully");
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      toast.error(
        (error instanceof Error ? error.message : String(error)) ||
          "Failed to update roles"
      );
    },
  });

  const handleToggleRole = (role: string, checked: boolean) => {
    const newRoles = checked
      ? [...(currentRoles || []), role]
      : currentRoles?.filter((r) => r !== role) || [];

    updateRolesMutation.mutate(newRoles);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage Staff Roles</DialogTitle>
          <DialogDescription>
            Assign or remove roles for this staff member
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {USER_ROLES.map((role) => (
              <div key={role.value} className="flex items-center space-x-2">
                <Checkbox
                  id={role.value}
                  checked={currentRoles?.includes(role.value)}
                  onCheckedChange={(checked) =>
                    handleToggleRole(role.value, checked as boolean)
                  }
                  _disabled={updateRolesMutation.isPending}
                />
                <Label
                  htmlFor={role.value}
                  className="cursor-pointer font-normal"
                >
                  {role.label}
                </Label>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
