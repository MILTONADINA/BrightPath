import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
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
import type { AppRole } from "@/types/supabase-helpers";

interface ManageRolesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffId: string;
}

const availableRoles = [
  { id: "teacher", label: "Teacher" },
  { id: "admin", label: "Administrator" },
  { id: "principal", label: "Principal" },
  { id: "hod", label: "Head of Department" },
  { id: "exam_officer", label: "Exam Officer" },
  { id: "finance", label: "Finance Officer" },
  { id: "librarian", label: "Librarian" },
];

export function ManageRolesDialog({
  open,
  onOpenChange,
  staffId,
}: ManageRolesDialogProps) {
  const queryClient = useQueryClient();

  const { data: currentRoles, isLoading } = useQuery({
    queryKey: ["staff-roles", staffId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", staffId);

      if (error) throw error;
      return data.map((r: unknown) => r.role as string);
    },
    enabled: open && !!staffId,
  });

  const updateRolesMutation = useMutation({
    mutationFn: async (roles: string[]) => {
      // Get current user's tenant and school
      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", staffId)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Delete existing roles
      await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", staffId);

      // Insert new roles
      const { error } = await supabase.from("user_roles").insert(
        roles.map((role) => ({
          user_id: staffId,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
          role: role as AppRole,
        }))
      );

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff-roles", staffId] });
      toast.success("Roles updated successfully");
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      toast.error((error instanceof Error ? error.message : String(error)) || "Failed to update roles");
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
            {availableRoles.map((role) => (
              <div key={role.id} className="flex items-center space-x-2">
                <Checkbox
                  id={role.id}
                  checked={currentRoles?.includes(role.id)}
                  onCheckedChange={(checked) =>
                    handleToggleRole(role.id, checked as boolean)
                  }
                  disabled={updateRolesMutation.isPending}
                />
                <Label
                  htmlFor={role.id}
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
