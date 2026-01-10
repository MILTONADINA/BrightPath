/**
 * Username Login Form
 * Alternative to email/password login using username
 */

import { useState, useMemo } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PersonIcon from "@mui/icons-material/Person";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { ErrorSummary } from "@/components/shared/ErrorSummary";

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
    resolver: zodResolver(usernameLoginSchema),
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
          navigate("/change-password");
        } else {
          onSuccess?.();
          navigate("/dashboard");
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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <ErrorSummary errors={formErrors} />
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="identifier">
          <PersonIcon className="inline h-4 w-4 mr-2" />
          Username or Email
        </Label>
        <Input
          id="identifier"
          {...register("identifier")}
          name="username"
          autoComplete="username"
          placeholder="john.doe or john@example.com"
          disabled={isSubmitting}
          className="touch-target-sm"
          aria-invalid={!!errors.identifier}
          aria-describedby={errors.identifier ? "identifier-error" : undefined}
        />
        {errors.identifier && (
          <p id="identifier-error" className="text-sm text-destructive" role="alert">
            {errors.identifier.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          {...register("password")}
          name="current-password"
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={isSubmitting}
          className="touch-target-sm"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
        />
        {errors.password && (
          <p id="password-error" className="text-sm text-destructive" role="alert">
            {errors.password.message}
          </p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
        Sign in
      </Button>
    </form>
  );
}
