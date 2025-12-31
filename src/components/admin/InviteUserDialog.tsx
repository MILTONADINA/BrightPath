/**
 * Invite User Dialog
 * Phase 1: Create username-based invitations
 */

import { useState, useEffect } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { validateUsername } from "@/lib/auth/usernameAuth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { createInvitation } from "@/lib/auth/invitations";
import { Alert, AlertDescription } from "@/components/ui/alert";

const inviteSchema = z.object({
  username: z
    .string()
    .min(4, "Username must be at least 4 characters")
    .max(32, "Username must be at most 32 characters")
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username can only contain letters, numbers, dots, underscores, and hyphens"
    ),
  display_name: z.string().min(2, "Display name is required"),
  email: z.string().email("Valid email required").optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.string().min(1, "Role is required"),
  tenant_note: z.string().optional(),
});

type InviteFormData = z.infer<typeof inviteSchema>;

interface InviteUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function InviteUserDialog({ open, onOpenChange, onSuccess }: InviteUserDialogProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [usernameValue, setUsernameValue] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    reset,
  } = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
  });

  const [role, setRole] = useState<string>("");

  // Debounced username availability check
  useEffect(() => {
    if (!usernameValue || usernameValue.length < 4) {
      setUsernameAvailable(null);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setCheckingUsername(true);
      try {
        const validation = await validateUsername(usernameValue);
        setUsernameAvailable(validation.valid);
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error('Username check error:', error);
        setUsernameAvailable(null);
      } finally {
        setCheckingUsername(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [usernameValue]);

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: "Content copied to clipboard",
    });
  };

  const onSubmit = async (data: InviteFormData) => {
    setIsSubmitting(true);
    try {
      const result = await createInvitation({
        username: data.username,
        display_name: data.display_name,
        email: data.email || undefined,
        phone: data.phone,
        role: data.role,
        tenant_note: data.tenant_note,
      });

      if (!result.success || !result.tempPassword || !result.invitation) {
        throw new Error(result.error || "Failed to create invitation");
      }

      const link = `${window.location.origin}/accept-invitation?token=${result.invitation.invitation_token}`;
      setInviteLink(link);
      setTempPassword(result.tempPassword);

      toast({
        title: "Invitation created!",
        description: "Share the link and temporary password with the user",
      });
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Create invitation error:", error);
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to create invitation",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    reset();
    setInviteLink(null);
    setTempPassword(null);
    setRole("");
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invite New User</DialogTitle>
          <DialogDescription>
            Create a username-based invitation. Email is optional - users can login with username alone.
          </DialogDescription>
        </DialogHeader>

        {inviteLink && tempPassword ? (
          <div className="space-y-4">
            <Alert>
              <AlertDescription>
                <p className="font-semibold mb-2">Invitation created successfully!</p>
                <p className="text-sm">Share these details with the user:</p>
              </AlertDescription>
            </Alert>

            <div className="space-y-3">
              <div>
                <Label>Invitation Link</Label>
                <div className="flex gap-2 mt-1">
                  <Input value={inviteLink} readOnly className="font-mono text-sm" />
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleCopy(inviteLink)}
                  >
                    {copied ? <CheckIcon className="h-4 w-4" /> : <ContentCopyIcon className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div>
                <Label>Temporary Password</Label>
                <div className="flex gap-2 mt-1">
                  <Input value={tempPassword} readOnly className="font-mono text-sm" />
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleCopy(tempPassword)}
                  >
                    <ContentCopyIcon className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  The user must change this password on first login
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-3">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-base sm:text-sm">
                  Username <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="username"
                  {...register("username")}
                  placeholder="john.doe"
                  disabled={isSubmitting}
                  className="text-base sm:text-sm min-h-[48px] sm:min-h-[44px] touch-manipulation"
                  onChange={(e) => {
                    setUsernameValue(e.target.value);
                    register("username").onChange(e);
                  }}
                />
                {errors.username && (
                  <p className="text-sm sm:text-xs text-destructive">{errors.username.message}</p>
                )}
                {checkingUsername && (
                  <p className="text-sm sm:text-xs text-muted-foreground">Checking availability...</p>
                )}
                {!checkingUsername && usernameAvailable === true && (
                  <p className="text-sm sm:text-xs text-green-600">✓ Username available</p>
                )}
                {!checkingUsername && usernameAvailable === false && (
                  <p className="text-sm sm:text-xs text-destructive">✗ Username already taken</p>
                )}
                <p className="text-sm sm:text-xs text-muted-foreground">
                  4-32 characters, letters, numbers, dots, underscores, hyphens
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="display_name" className="text-base sm:text-sm">
                  Display Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="display_name"
                  {...register("display_name")}
                  placeholder="John Doe"
                  disabled={isSubmitting}
                  className="text-base sm:text-sm min-h-[48px] sm:min-h-[44px] touch-manipulation"
                />
                {errors.display_name && (
                  <p className="text-sm sm:text-xs text-destructive">{errors.display_name.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-3">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-base sm:text-sm">Email (Optional)</Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="john@example.com"
                  disabled={isSubmitting}
                  className="text-base sm:text-sm min-h-[48px] sm:min-h-[44px] touch-manipulation"
                />
                {errors.email && (
                  <p className="text-sm sm:text-xs text-destructive">{errors.email.message}</p>
                )}
                <p className="text-sm sm:text-xs text-muted-foreground">
                  If provided, user can login with email. Otherwise, they'll use username only.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="text-base sm:text-sm">Phone (Optional)</Label>
                <Input
                  id="phone"
                  {...register("phone")}
                  placeholder="+254..."
                  disabled={isSubmitting}
                  className="text-base sm:text-sm min-h-[48px] sm:min-h-[44px] touch-manipulation"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">
                Role <span className="text-destructive">*</span>
              </Label>
              <Select
                value={role}
                onValueChange={(value) => {
                  setRole(value);
                  setValue("role", value);
                }}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="teacher">Teacher</SelectItem>
                  <SelectItem value="hod">Head of Department</SelectItem>
                  <SelectItem value="principal">Principal</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="finance">Finance</SelectItem>
                  <SelectItem value="exam_officer">Exam Officer</SelectItem>
                </SelectContent>
              </Select>
              {errors.role && (
                <p className="text-sm text-destructive">{errors.role.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="tenant_note">Internal Note (Optional)</Label>
              <Textarea
                id="tenant_note"
                {...register("tenant_note")}
                placeholder="Add any internal notes about this invitation..."
                rows={2}
                disabled={isSubmitting}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                Create Invitation
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
