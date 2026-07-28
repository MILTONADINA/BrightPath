/**
 * InviteUserForm — form for creating a new user invitation.
 */
import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  validateUsername,
  type UsernameValidation,
} from "@/lib/auth/usernameAuth";
import {
  inviteSchema,
  inviteUsernameSchema,
  type InviteFormData,
} from "./InviteUserForm.types";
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
import { Box } from "@mui/material";

interface InviteUserFormProps {
  tenantId: string | undefined;
  isSubmitting: boolean;
  onSubmit: (data: InviteFormData) => void;
  onCancel: () => void;
}

type CheckedUsername = UsernameValidation & { value: string };

export function InviteUserForm({ tenantId, isSubmitting, onSubmit, onCancel }: InviteUserFormProps) {
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<CheckedUsername | null>(null);
  const [usernameValue, setUsernameValue] = useState("");
  const [role, setRole] = useState<string>("");

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    reset,
  } = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
  });

  const hasCurrentUsernameCheck = usernameCheck?.value === usernameValue;
  const usernameAvailable =
    hasCurrentUsernameCheck &&
    usernameCheck.valid &&
    usernameCheck.available;

  // Debounced username availability check
  useEffect(() => {
    setUsernameCheck(null);
    setCheckingUsername(false);

    if (!inviteUsernameSchema.safeParse(usernameValue).success) {
      return;
    }

    if (!tenantId) {
      return;
    }

    let active = true;
    const timeoutId = setTimeout(async () => {
      setCheckingUsername(true);
      try {
        const validation = await validateUsername(usernameValue, tenantId);
        if (active) {
          setUsernameCheck({ ...validation, value: usernameValue });
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error('Username check error:', error);
      } finally {
        if (active) {
          setCheckingUsername(false);
        }
      }
    }, 500);

    return () => {
      // A slower response for an old value must never approve the new value.
      active = false;
      clearTimeout(timeoutId);
    };
  }, [usernameValue, tenantId]);

  // Expose reset for parent
  const handleFormReset = () => {
    reset();
    setRole("");
    setUsernameValue("");
    setUsernameCheck(null);
  };

  const submitAvailableUsername = (data: InviteFormData) => {
    // A disabled button does not guard implicit/programmatic form submission.
    // Re-check the exact validated value before creating an invitation.
    if (!usernameAvailable) return;
    return onSubmit(data);
  };

  return (
    <Box component="form" onSubmit={handleSubmit(submitAvailableUsername)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { sm: 1.5 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="username" sx={{ fontSize: { sm: '0.875rem' } }}>
            Username <Box component="span" sx={{ color: 'error.main' }}>*</Box>
          </Label>
          <Input
            id="username"
            {...register("username")}
            placeholder="john_doe"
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
          {!checkingUsername && usernameAvailable && (
            <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'success.main' }}>&#10003; Username available</Box>
          )}
          {!checkingUsername && hasCurrentUsernameCheck && !usernameAvailable && (
            <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>
              &#10007; {usernameCheck?.error ?? "Username is unavailable"}
            </Box>
          )}
          <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
            3-20 characters, letters, numbers, and underscores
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
          <Label htmlFor="email" sx={{ fontSize: { sm: '0.875rem' } }}>
            Email <Box component="span" sx={{ color: 'error.main' }}>*</Box>
          </Label>
          <Input
            id="email"
            type="email"
            {...register("email")}
            placeholder="john@example.com"
            disabled={isSubmitting}
            required
            sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
          />
          {errors.email && (
            <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>{errors.email.message}</Box>
          )}
          <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
            Required for account activation and sign in.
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
          onClick={() => { handleFormReset(); onCancel(); }}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || checkingUsername || !usernameAvailable}
        >
          {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
          Create Invitation
        </Button>
      </Box>
    </Box>
  );
}
