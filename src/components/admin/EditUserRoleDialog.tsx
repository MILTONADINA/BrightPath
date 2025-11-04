import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { UserCog } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface EditUserRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    id: string;
    full_name: string;
    email: string;
    user_roles: Array<{ role: string }>;
  } | null;
}

const AVAILABLE_ROLES = [
  { value: "admin", label: "Admin" },
  { value: "principal", label: "Principal" },
  { value: "teacher", label: "Teacher" },
  { value: "exam_officer", label: "Exam Officer" },
  { value: "hod", label: "HOD" },
  { value: "finance", label: "Finance Officer" },
  { value: "librarian", label: "Librarian" },
];

export function EditUserRoleDialog({ open, onOpenChange, user }: EditUserRoleDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      setSelectedRoles(user.user_roles.map(ur => ur.role));
    }
  }, [user]);

  const updateRolesMutation = useMutation({
    mutationFn: async (roles: string[]) => {
      if (!user || !profile?.tenant_id || !profile?.school_id) {
        throw new Error("Required information missing");
      }

      // Delete existing roles
      await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", user.id)
        .eq("tenant_id", profile.tenant_id);

      // Insert new roles
      if (roles.length > 0) {
        const { error } = await supabase
          .from("user_roles")
          .insert(
            roles.map(role => ({
              user_id: user.id,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
              role: role as any,
            }))
          );

        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("User roles updated successfully");
      queryClient.invalidateQueries({ queryKey: ["tenant-users"] });
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update roles");
    },
  });

  const handleToggleRole = (role: string) => {
    setSelectedRoles(prev =>
      prev.includes(role)
        ? prev.filter(r => r !== role)
        : [...prev, role]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateRolesMutation.mutate(selectedRoles);
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCog className="h-5 w-5" />
            Edit User Roles
          </DialogTitle>
          <DialogDescription>
            Manage role assignments for {user.full_name}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="py-4">
            <div className="space-y-4">
              <div className="text-sm font-medium">
                User: <span className="text-muted-foreground">{user.email}</span>
              </div>
              <div className="space-y-3">
                <Label>Assigned Roles</Label>
                {AVAILABLE_ROLES.map((role) => (
                  <div key={role.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`role-${role.value}`}
                      checked={selectedRoles.includes(role.value)}
                      onCheckedChange={() => handleToggleRole(role.value)}
                    />
                    <label
                      htmlFor={`role-${role.value}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {role.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateRolesMutation.isPending}>
              {updateRolesMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
