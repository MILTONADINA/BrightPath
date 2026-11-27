/**
 * Username Login Form
 * Alternative to email/password login using username
 */

import { useState, useMemo } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PersonIcon from "@mui/icons-material/Person";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { ErrorSummary } from "@/components/shared/ErrorSummary";
import { Box } from "@mui/material";

const usernameLoginSchema = z.object({
  identifier: z.string().min(1, "Username or email required"),
  password: z.string().min(1, "Password required"),
});

type UsernameLoginFormData = z.infer<typeof usernameLoginSchema>;

interface UsernameLoginFormProps {
  onSuccess?: () => void;
}

export function UsernameLoginForm({ onSuccess }: UsernameLoginFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UsernameLoginFormData>({
    resolver: zodFormResolver(usernameLoginSchema),
  });

  const onSubmit = async (data: UsernameLoginFormData) => {
    setIsSubmitting(true);
    setError(null);

    try {
      const result = await loginWithUsernameOrEmail(data.identifier, data.password);

      if (!result.success) {
        throw new Error(result.error || "Sign in failed");
      }

      // Navigate to dashboard or password change
      try {
        if (result.requiresPasswordChange) {
          void navigate("/reset-password"); // void: router navigation does not reject unhandled
        } else {
          onSuccess?.();
          void navigate("/dashboard"); // void: router navigation does not reject unhandled
        }
      } catch (error) {
        // Silently handle navigation errors to prevent console errors
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error('[UsernameLoginForm] Navigation error:', error);
      }
    } catch (err: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Sign in error:", err);
      setError((err as Error).message || "Invalid username/email or password");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Convert form errors to ErrorSummary format
  const formErrors = useMemo(() => {
    const errorList: Array<{ field: string; message: string }> = [];
    if (errors.identifier) {
      errorList.push({ field: "identifier", message: errors.identifier.message || "Invalid identifier" });
    }
    if (errors.password) {
      errorList.push({ field: "password", message: errors.password.message || "Invalid password" });
    }
    return errorList;
  }, [errors]);

  return (
    <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <ErrorSummary errors={formErrors} />
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="identifier">
          <PersonIcon sx={{ display: 'inline', height: 16, width: 16, mr: 1 }} />
          Username or Email
        </Label>
        <Input
          id="identifier"
          {...register("identifier")}
          name="username"
          autoComplete="username"
          placeholder="john.doe or john@example.com"
          disabled={isSubmitting}

          aria-invalid={!!errors.identifier}
          aria-describedby={errors.identifier ? "identifier-error" : undefined}
        />
        {errors.identifier && (
          <Box component="p" id="identifier-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
            {errors.identifier.message}
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          {...register("password")}
          name="current-password"
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={isSubmitting}

          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
        />
        {errors.password && (
          <Box component="p" id="password-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
            {errors.password.message}
          </Box>
        )}
      </Box>

      <Button type="submit" sx={{ width: '100%' }} disabled={isSubmitting}>
        {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
        Sign in
      </Button>
    </Box>
  );
}
