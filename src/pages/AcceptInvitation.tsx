import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const setupSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<{
    id: string;
    tenant_id: string;
    invited_by: string;
    username: string;
    display_name: string;
    email: string | null;
    phone: string | null;
    role: string;
    department_id: string | null;
    class_id: string | null;
    status: string;
    invitation_token: string;
    expires_at: string;
    accepted_at: string | null;
    created_at: string;
    tenant_note: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const loadInvitation = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("user_invitations_v2")
        .select("*")
        .eq("invitation_token", token || '')
        .eq("status", "pending")
        .single();

      if (error || !data) {
        setError("Invitation not found or already used");
        setLoading(false);
        return;
      }

      // Check expiration
      if (new Date(data.expires_at) < new Date()) {
        setError("This invitation has expired");
        setLoading(false);
        return;
      }

      setInvitation({
        id: data.id,
        tenant_id: data.tenant_id,
        invited_by: data.invited_by || '',
        username: data.username,
        display_name: data.display_name,
        email: data.email,
        phone: data.phone,
        role: data.role,
        department_id: data.department_id,
        class_id: data.class_id,
        status: data.status,
        invitation_token: data.invitation_token,
        expires_at: data.expires_at,
        accepted_at: data.accepted_at,
        created_at: data.created_at,
        tenant_note: data.tenant_note,
      });
      setLoading(false);
    } catch (err: unknown) {
      setError("Failed to load invitation");
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setError("Invalid invitation link");
      setLoading(false);
      return;
    }

    loadInvitation();
  }, [token, loadInvitation]);

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationErrors({});

    // Validate
    try {
      setupSchema.parse({ password, confirmPassword });
    } catch (err) {
      if (err instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        err.errors.forEach((error) => {
          if (error.path[0]) {
            errors[error.path[0].toString()] = error.message;
          }
        });
        setValidationErrors(errors);
        return;
      }
    }

    setSubmitting(true);

    try {
      if (!invitation) {
        setError("Invalid invitation data");
        setSubmitting(false);
        return;
      }

      // Sign up the user
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: invitation.email || '',
        password: password,
        options: {
          data: {
            full_name: invitation.display_name,
            username: invitation.username,
          },
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (signUpError) {
        if (signUpError.message.includes("already registered")) {
          setError("This email is already registered. Please sign in instead.");
        } else {
          setError(signUpError.message);
        }
        setSubmitting(false);
        return;
      }

      if (!authData.user) {
        setError("Failed to create account");
        setSubmitting(false);
        return;
      }

      // Create profile
      const { error: profileError } = await supabase
        .from("profiles")
        .insert([
          {
            id: authData.user.id,
            tenant_id: invitation.tenant_id,
            full_name: invitation.display_name,
            email: invitation.email ?? null,
            phone: invitation.phone ?? null,
          } as any,
        ]);

      if (profileError) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Profile creation error:", profileError);
      }

      // Assign role
      const { error: roleError } = await supabase
        .from("user_roles")
        .insert([{
          user_id: authData.user.id,
          tenant_id: invitation.tenant_id,
          role: invitation.role as 'admin' | 'exam_officer' | 'finance' | 'hod' | 'owner' | 'parent' | 'platform_admin' | 'principal' | 'school_admin' | 'student' | 'teacher' | 'vendor',
        }]);

      if (roleError) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Role assignment error:", roleError);
      }

      // Mark invitation as accepted
      await supabase
        .from("user_invitations_v2")
        .update({
          status: "accepted",
          accepted_at: new Date().toISOString(),
        })
        .eq("id", invitation.id);

      toast.success("Account created successfully!");

      // Sign in the user
      await supabase.auth.signInWithPassword({
        email: invitation.email || '',
        password: password,
      });

      // Redirect to dashboard
      setTimeout(() => {
        navigate("/");
      }, 1000);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to accept invitation";
      setError(errorMessage);
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
        <Card className="w-full max-w-md">
          <CardContent className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Invalid Invitation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button
              className="w-full mt-4"
              onClick={() => navigate("/auth")}
            >
              Go to sign in
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            Complete Your Account Setup
          </CardTitle>
          <CardDescription>
            You've been invited to join as <strong>{invitation?.role?.replace('_', ' ') || 'member'}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 mb-6 p-4 bg-muted rounded-lg">
            <div>
              <p className="text-sm text-muted-foreground">Name</p>
              <p className="font-medium">{invitation?.display_name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="font-medium">{invitation?.email}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Username</p>
              <p className="font-medium">{invitation?.username}</p>
            </div>
          </div>

          <form onSubmit={handleAccept} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">
                Create Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationErrors.password) {
                    setValidationErrors({ ...validationErrors, password: "" });
                  }
                }}
                placeholder="Minimum 8 characters"
                required
                className={cn(
                  "min-h-[48px] touch-manipulation",
                  validationErrors.password ? "border-destructive" : ""
                )}
                aria-invalid={!!validationErrors.password}
                aria-describedby={validationErrors.password ? "password-error" : undefined}
              />
              {validationErrors.password && (
                <p id="password-error" className="text-sm text-destructive" role="alert">
                  {validationErrors.password}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">
                Confirm Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (validationErrors.confirmPassword) {
                    setValidationErrors({ ...validationErrors, confirmPassword: "" });
                  }
                }}
                placeholder="Re-enter your password"
                required
                className={cn(
                  "min-h-[48px] touch-manipulation",
                  validationErrors.confirmPassword ? "border-destructive" : ""
                )}
                aria-invalid={!!validationErrors.confirmPassword}
                aria-describedby={validationErrors.confirmPassword ? "confirmPassword-error" : undefined}
              />
              {validationErrors.confirmPassword && (
                <p id="confirmPassword-error" className="text-sm text-destructive" role="alert">
                  {validationErrors.confirmPassword}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating Account...
                </>
              ) : (
                "Accept Invitation & Create Account"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
