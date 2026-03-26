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
import { useToast } from "@/hooks/useToast";
import { useInvitations } from "@/hooks/useInvitations";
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

import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";

export function InviteUserDialog({ open, onOpenChange, onSuccess }: InviteUserDialogProps) {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [usernameValue, setUsernameValue] = useState("");

  const { createInvitation, isCreating: isSubmitting } = useInvitations();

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

    if (!profile?.tenant_id) {
        return;
    }

    const timeoutId = setTimeout(async () => {
      setCheckingUsername(true);
      try {
        const validation = await validateUsername(usernameValue, profile.tenant_id);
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
  }, [usernameValue, profile?.tenant_id]);

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: "Content copied to clipboard",
    });
  };

  const onSubmit = (data: InviteFormData) => {
    createInvitation(
      {
        username: data.username,
        display_name: data.display_name,
        email: data.email || undefined,
        phone: data.phone,
        role: data.role,
        tenant_note: data.tenant_note,
      },
      {
        onSuccess: (result) => {
          if (!result.invitation || !result.tempPassword) {
            toast({
              title: "Error",
              description: "Failed to generate invitation details",
              variant: "destructive",
            });
            return;
          }

          const link = `${window.location.origin}/accept-invitation?token=${result.invitation.invitation_token}`;
          setInviteLink(link);
          setTempPassword(result.tempPassword);

          // Success toast is handled by the hook, but we can add more specific messaging if needed or just rely on the UI update
        },
      }
    );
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
      <DialogContent sx={{ maxWidth: { sm: '2xl' }, maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Invite New User</DialogTitle>
          <DialogDescription>
            Create a username-based invitation. Email is optional - users can login with username alone.
          </DialogDescription>
        </DialogHeader>

        {inviteLink && tempPassword ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <AlertDescription>
                <Box component="p" sx={{ fontWeight: 600, mb: 1 }}>Invitation created successfully!</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>Share these details with the user:</Box>
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <div>
                <Label>Invitation Link</Label>
                <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                  <Input value={inviteLink} readOnly sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }} />
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleCopy(inviteLink)}
                  >
                    {copied ? <CheckIcon sx={{ height: 16, width: 16 }} /> : <ContentCopyIcon sx={{ height: 16, width: 16 }} />}
                  </Button>
                </Box>
              </div>

              <div>
                <Label>Temporary Password</Label>
                <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                  <Input value={tempPassword} readOnly sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }} />
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleCopy(tempPassword)}
                  >
                    <ContentCopyIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  The user must change this password on first login
                </Box>
              </div>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
              <Button onClick={handleClose}>Done</Button>
            </Box>
          </Box>
        ) : (
          <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="username" sx={{ fontSize: { sm: '0.875rem' } }}>
                  Username <Box component="span" sx={{ color: 'error.main' }}>*</Box>
                </Label>
                <Input
                  id="username"
                  {...register("username")}
                  placeholder="john.doe"
                  disabled={isSubmitting}
                  sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                  onChange={(e) => {
                    setUsernameValue(e.target.value);
                    register("username").onChange(e);
                  }}
                />
                {errors.username && (
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>{errors.username.message}</Box>
                )}
                {checkingUsername && (
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>Checking availability...</Box>
                )}
                {!checkingUsername && usernameAvailable === true && (
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'success.main' }}>✓ Username available</Box>
                )}
                {!checkingUsername && usernameAvailable === false && (
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>✗ Username already taken</Box>
                )}
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                  4-32 characters, letters, numbers, dots, underscores, hyphens
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="display_name" sx={{ fontSize: { sm: '0.875rem' } }}>
                  Display Name <Box component="span" sx={{ color: 'error.main' }}>*</Box>
                </Label>
                <Input
                  id="display_name"
                  {...register("display_name")}
                  placeholder="John Doe"
                  disabled={isSubmitting}
                  sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                />
                {errors.display_name && (
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>{errors.display_name.message}</Box>
                )}
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="email" sx={{ fontSize: { sm: '0.875rem' } }}>Email (Optional)</Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="john@example.com"
                  disabled={isSubmitting}
                  sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                />
                {errors.email && (
                  <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>{errors.email.message}</Box>
                )}
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                  If provided, user can login with email. Otherwise, they'll use username only.
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone" sx={{ fontSize: { sm: '0.875rem' } }}>Phone (Optional)</Label>
                <Input
                  id="phone"
                  {...register("phone")}
                  placeholder="+254..."
                  disabled={isSubmitting}
                  sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="role">
                Role <Box component="span" sx={{ color: 'error.main' }}>*</Box>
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
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.role.message}</Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="tenant_note">Internal Note (Optional)</Label>
              <Textarea
                id="tenant_note"
                {...register("tenant_note")}
                placeholder="Add any internal notes about this invitation..."
                rows={2}
                disabled={isSubmitting}
              />
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                Create Invitation
              </Button>
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
