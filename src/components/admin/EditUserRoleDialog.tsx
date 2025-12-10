import { useState, useEffect } from "react";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { UserCog, AlertCircle } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { USER_ROLES } from "@/lib/constants/roles";

interface EditUserRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    user_roles: Array<{ role: string }>;
  } | null;
}

// Validation schema
const userEditSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name too long"),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255, "Email too long"),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((value) => {
      if (!value) return true;
      return /^\+?[1-9]\d{1,14}$/.test(value);
    }, "Invalid phone number format"),
});

// Use canonical USER_ROLES from roles.ts

export function EditUserRoleDialog({
  open,
  onOpenChange,
  user,
}: EditUserRoleDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
  });
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    if (user) {
      setSelectedRoles(user.user_roles.map((ur) => ur.role));
      setFormData({
        full_name: user.full_name || "",
        email: user.email || "",
        phone: user.phone || "",
      });
      setValidationErrors({});
    }
  }, [user]);

  const updateUserMutation = useMutation({
    mutationFn: async ({
      roles,
      profileData,
    }: {
      roles: string[];
      profileData: typeof formData;
    }) => {
      if (!user || !profile?.tenant_id || !profile?.school_id) {
        throw new Error("Required information missing");
      }

      // Update profile information
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: profileData.full_name,
          email: profileData.email || undefined,
          phone: profileData.phone || undefined,
        })
        .eq("id", user.id)
        .eq("tenant_id", profile.tenant_id);

      if (profileError) {
        throw new Error(`Failed to update profile: ${profileError.message}`);
      }

      // Delete existing roles
      const { error: deleteError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", user.id)
        .eq("tenant_id", profile.tenant_id);

      if (deleteError) {
        throw new Error(`Failed to update roles: ${deleteError.message}`);
      }

      // Insert new roles
      if (roles.length > 0) {
        const { error: insertError } = await supabase.from("user_roles").insert(
          roles.map((role) => ({
            user_id: user.id,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
            role: role as
              | "admin"
              | "exam_officer"
              | "finance"
              | "hod"
              | "owner"
              | "parent"
              | "platform_admin"
              | "principal"
              | "school_admin"
              | "student"
              | "teacher"
              | "vendor",
          }))
        );

        if (insertError) {
          throw new Error(`Failed to assign roles: ${insertError.message}`);
        }
      }
    },
    onSuccess: () => {
      toast.success("User updated successfully");
      queryClient.invalidateQueries({ queryKey: ["tenant-users"] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      onOpenChange(false);
    },
    onError: async (error: unknown) => {
      const errorMessage = (error as Error).message || "Failed to update user";
      toast.error(errorMessage);
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Update user error:", error);
    },
  });

  const handleToggleRole = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationErrors({});

    // Validate form data
    try {
      userEditSchema.parse(formData);
      updateUserMutation.mutate({
        roles: selectedRoles,
        profileData: formData,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        error.errors.forEach((zodError) => {
          if (zodError.path[0]) {
            errors[zodError.path[0].toString()] = zodError.message;
          }
        });
        setValidationErrors(errors);
        toast.error("Please fix the validation errors");
      }
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCog className="h-5 w-5" />
            Edit User
          </DialogTitle>
          <DialogDescription>
            Update user information and role assignments
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="py-4 space-y-4">
            {Object.keys(validationErrors).length > 0 && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Please fix the errors below before submitting
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="full_name">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => {
                  setFormData({ ...formData, full_name: e.target.value });
                  if (validationErrors.full_name) {
                    setValidationErrors({ ...validationErrors, full_name: "" });
                  }
                }}
                placeholder="John Doe"
                required
                className={
                  validationErrors.full_name ? "border-destructive" : ""
                }
              />
              {validationErrors.full_name && (
                <p className="text-sm text-destructive">
                  {validationErrors.full_name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">
                Email Address <span className="text-destructive">*</span>
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  if (validationErrors.email) {
                    setValidationErrors({ ...validationErrors, email: "" });
                  }
                }}
                placeholder="john@example.com"
                required
                className={validationErrors.email ? "border-destructive" : ""}
              />
              {validationErrors.email && (
                <p className="text-sm text-destructive">
                  {validationErrors.email}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => {
                  setFormData({ ...formData, phone: e.target.value });
                  if (validationErrors.phone) {
                    setValidationErrors({ ...validationErrors, phone: "" });
                  }
                }}
                placeholder="+254712345678"
                className={validationErrors.phone ? "border-destructive" : ""}
              />
              {validationErrors.phone && (
                <p className="text-sm text-destructive">
                  {validationErrors.phone}
                </p>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t">
              <Label>Assigned Roles</Label>
              {USER_ROLES.map((role) => (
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
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={updateUserMutation.isPending}>
              {updateUserMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
