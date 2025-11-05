/**
 * Username Login Form
 * Alternative to email/password login using username
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, User } from "lucide-react";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";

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
        throw new Error(result.error || "Login failed");
      }

      // Navigate to dashboard or password change
      if (result.requiresPasswordChange) {
        navigate("/change-password");
      } else {
        onSuccess?.();
        navigate("/dashboard");
      }
    } catch (err: any) {
      console.error("Login error:", err);
      setError(err.message || "Invalid username/email or password");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="identifier">
          <User className="inline h-4 w-4 mr-2" />
          Username or Email
        </Label>
        <Input
          id="identifier"
          {...register("identifier")}
          placeholder="john.doe or john@example.com"
          disabled={isSubmitting}
          className="min-h-[44px]"
        />
        {errors.identifier && (
          <p className="text-sm text-destructive">{errors.identifier.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          {...register("password")}
          placeholder="Enter your password"
          disabled={isSubmitting}
          className="min-h-[44px]"
        />
        {errors.password && (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Sign in
      </Button>
    </form>
  );
}
