import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { createInvitation } from "@/lib/api/invitations";
import { Box } from "@mui/material";

// Validation schema
const invitationSchema = z.object({
  fullName: z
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
  role: z.enum([
    "admin",
    "principal",
    "teacher",
    "exam_officer",
    "hod",
    "finance",
  ]),
});

interface SendInvitationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SendInvitationDialog({
  open,
  onOpenChange,
}: SendInvitationDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    role: "",
  });
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});

  const sendInvitationMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information missing");
      }

      // Generate username from email
      const username = formData.email
        .split("@")[0]
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_");

      // Use the createInvitation function which handles:
      // - Secure password hashing via edge function
      // - Automatic email sending if configured
      // - Rate limiting
      // - Proper invitation workflow
      const result = await createInvitation({
        username: username,
        display_name: formData.fullName,
        email: formData.email,
        phone: formData.phone || undefined,
        role: formData.role,
        expires_hours: 168, // 7 days
      });

      if (!result.success) {
        throw new Error(result.error || "Failed to create invitation");
      }

      return result.invitation;
    },
    onSuccess: () => {
      toast.success("Invitation sent successfully");
      queryClient.invalidateQueries({ queryKey: ["tenant-users"] });
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      setFormData({ fullName: "", email: "", phone: "", role: "" });
      setValidationErrors({});
      onOpenChange(false);
    },
    onError: async (error: unknown) => {
      const errorMessage =
        (error as Error).message || "Failed to send invitation";
      toast.error(errorMessage);
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Invitation error:", error);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationErrors({});

    // Validate form data
    try {
      invitationSchema.parse(formData);
      sendInvitationMutation.mutate();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        error.issues.forEach((zodError) => {
          if (zodError.path[0]) {
            errors[zodError.path[0].toString()] = zodError.message;
          }
        });
        setValidationErrors(errors);
        toast.error("Please fix the validation errors");
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MailIcon sx={{ height: 20, width: 20 }} />
            Send User Invitation
          </DialogTitle>
          <DialogDescription>
            Invite a new user to join your school. They'll receive an email with
            setup instructions.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            {Object.keys(validationErrors).length > 0 && (
              <Alert variant="destructive">
                <ErrorIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                  Please fix the errors below before submitting
                </AlertDescription>
              </Alert>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="fullName">
                Full Name <Box component="span" sx={{ color: 'error.main' }}>*</Box>
              </Label>
              <Input
                id="fullName"
                value={formData.fullName}
                onChange={(e) => {
                  setFormData({ ...formData, fullName: e.target.value });
                  if (validationErrors.fullName) {
                    setValidationErrors({ ...validationErrors, fullName: "" });
                  }
                }}
                placeholder="John Doe"
                required
                sx={validationErrors.fullName ? { '& .MuiOutlinedInput-notchedOutline': { borderColor: 'error.main' } } : undefined}
              />
              {validationErrors.fullName && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {validationErrors.fullName}
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">
                Email Address <Box component="span" sx={{ color: 'error.main' }}>*</Box>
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
                sx={validationErrors.email ? { '& .MuiOutlinedInput-notchedOutline': { borderColor: 'error.main' } } : undefined}
              />
              {validationErrors.email && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {validationErrors.email}
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                sx={validationErrors.phone ? { '& .MuiOutlinedInput-notchedOutline': { borderColor: 'error.main' } } : undefined}
              />
              {validationErrors.phone && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {validationErrors.phone}
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="role">
                Role <Box component="span" sx={{ color: 'error.main' }}>*</Box>
              </Label>
              <Select
                value={formData.role}
                onValueChange={(value) => {
                  setFormData({ ...formData, role: value });
                  if (validationErrors.role) {
                    setValidationErrors({ ...validationErrors, role: "" });
                  }
                }}
              >
                <SelectTrigger
                  id="role"
                  style={validationErrors.role ? { borderColor: 'hsl(var(--destructive))' } : undefined}
                >
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="principal">Principal</SelectItem>
                  <SelectItem value="teacher">Teacher</SelectItem>
                  <SelectItem value="exam_officer">Exam Officer</SelectItem>
                  <SelectItem value="hod">HOD</SelectItem>
                  <SelectItem value="finance">Finance Officer</SelectItem>
                </SelectContent>
              </Select>
              {validationErrors.role && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {validationErrors.role}
                </Box>
              )}
            </Box>
          </Box>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={sendInvitationMutation.isPending}>
              {sendInvitationMutation.isPending
                ? "Sending..."
                : "Send Invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
