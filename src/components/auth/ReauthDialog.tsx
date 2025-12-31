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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <LockIcon className="h-5 w-5 text-warning" />
            <DialogTitle>Verify Your Identity</DialogTitle>
          </div>
          <DialogDescription>
            This action requires verification. Please enter your password to continue.
            {entityType && (
              <span className="block mt-2 text-sm text-muted-foreground">
                Accessing: <span className="font-medium">{entityType.replace(/_/g, ' ')}</span>
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          {error && (
            <Alert variant="destructive">
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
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
          </div>

          <div className="flex justify-end gap-2">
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
          </div>
        </form>

        <div className="text-xs text-muted-foreground mt-4 p-3 bg-muted rounded-md">
          <p className="flex items-center gap-2">
            <LockIcon className="h-3 w-3" />
            Your session will remain verified for 15 minutes
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
