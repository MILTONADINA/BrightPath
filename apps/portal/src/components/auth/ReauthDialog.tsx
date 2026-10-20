/**
 * Re-authentication Dialog
 * Phase 1: Modal for step-up authentication
 */

import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import LockIcon from "@mui/icons-material/Lock";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

interface ReauthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReauth: (password: string) => Promise<{ success: boolean; error?: string }>;
  entityType?: string;
}

export function ReauthDialog({
  open,
  onOpenChange,
  onReauth,
  entityType
}: ReauthDialogProps) {
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const result = await onReauth(password);

      if (result.success) {
        setPassword("");
        onOpenChange(false);
      } else {
        setError(result.error || "Authentication failed");
      }
    } catch (err: unknown) {
      setError((err as Error).message || "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
        <DialogHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LockIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
            <DialogTitle>Verify Your Identity</DialogTitle>
          </Box>
          <DialogDescription>
            This action requires verification. Please enter your password to continue.
            {entityType && (
              <Box component="span" sx={{ display: 'block', mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                Accessing: <Box component="span" sx={{ fontWeight: 500 }}>{entityType.replace(/_/g, ' ')}</Box>
              </Box>
            )}
          </DialogDescription>
        </DialogHeader>

        <Box component="form" onSubmit={(e) => { void handleSubmit(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
          {error && (
            <Alert variant="destructive">
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="reauth-password">Password</Label>
            <Input
              id="reauth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoFocus
              required
              disabled={isSubmitting}
            />
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !password}>
              {isSubmitting ? "Verifying..." : "Verify"}
            </Button>
          </Box>
        </Box>

        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 2, p: 1.5, bgcolor: 'grey.100', borderRadius: 1 }}>
          <Box component="p" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LockIcon sx={{ height: 12, width: 12 }} />
            Your session will remain verified for 15 minutes
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
