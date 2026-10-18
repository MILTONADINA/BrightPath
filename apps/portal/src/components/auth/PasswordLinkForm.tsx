import { useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { createPasswordSchema } from "@/lib/passwordPolicy";

const linkPasswordSchema = createPasswordSchema({
  minLength: 12,
  preventCommonPasswords: false,
  preventUserInfo: false,
});

interface PasswordLinkFormProps {
  title: string;
  description: string;
  submitLabel: string;
  busy: boolean;
  /** A server outcome to show above the fields (never an account or token detail). */
  error: string | null;
  /** The password rules the server listed for a refused password. */
  hints: readonly string[];
  onSubmit: (password: string) => void;
  onBack: () => void;
}

/**
 * INV-SEC-030: choosing the password a single-use link sets. The checks here
 * are courtesy only (the backend enforces its own policy BEFORE it claims the
 * link, so a weak password never burns it). The fields clear when the form
 * leaves the page, and nothing here ever stores or logs a password.
 */
export function PasswordLinkForm({
  title,
  description,
  submitLabel,
  busy,
  error,
  hints,
  onSubmit,
  onBack,
}: PasswordLinkFormProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setLocalError("The two passwords do not match.");
      return;
    }
    const checked = linkPasswordSchema.safeParse(password);
    if (!checked.success) {
      setLocalError(checked.error.issues.map((issue) => issue.message).join(" "));
      return;
    }
    setLocalError(null);
    onSubmit(password);
  };

  const shown = localError ?? error;
  return (
    <Box sx={{ p: { sm: 2 }, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Card sx={{ width: "100%", maxWidth: "md" }}>
        <CardHeader sx={{ textAlign: "center", alignItems: "center" }}>
          <Box sx={{ width: 48, height: 48, mb: 1, borderRadius: "9999px", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "primary.light" }}>
            <SchoolIcon sx={{ height: 24, width: 24, color: "primary.main" }} aria-hidden />
          </Box>
          <CardTitle sx={{ fontSize: "1.5rem" }}>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="form" onSubmit={submit} noValidate sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {shown && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  {shown}
                  {!localError && hints.length > 0 && (
                    <Box component="ul" sx={{ m: 0, mt: 1, pl: 2 }}>
                      {hints.map((rule) => (
                        <li key={rule}>{rule}</li>
                      ))}
                    </Box>
                  )}
                </AlertDescription>
              </Alert>
            )}
            <PasswordInput
              id="new-password"
              label="New password"
              placeholder="Enter a new password"
              value={password}
              onChange={setPassword}
              onClear={() => setPassword("")}
              required
              showStrength
            />
            <Box component="p" sx={{ m: 0, fontSize: "0.75rem", color: "text.secondary" }}>
              At least 12 characters, with an uppercase letter, a lowercase letter, a number and a special character.
            </Box>
            <PasswordInput
              id="confirm-password"
              label="Confirm new password"
              placeholder="Re-enter the new password"
              value={confirm}
              onChange={setConfirm}
              onClear={() => setConfirm("")}
              required
              showStrength={false}
              showMatchIndicator
              matchValue={password}
            />
            <Button type="submit" sx={{ width: "100%", minHeight: 44 }} disabled={busy}>
              {busy && <CircularProgress size={16} sx={{ mr: 1 }} aria-hidden />}
              {submitLabel}
            </Button>
            <Box sx={{ textAlign: "center" }}>
              <Button type="button" variant="link" onClick={onBack}>
                Back to sign in
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
