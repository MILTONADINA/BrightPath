import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ReAuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  actionDescription: string;
}

export function ReAuthDialog({ open, onOpenChange, onSuccess, actionDescription }: ReAuthDialogProps) {
  const [totpCode, setTotpCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<Date | null>(null);
  const [remainingTime, setRemainingTime] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    if (!cooldownUntil) return;
    
    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.floor((cooldownUntil.getTime() - now) / 1000));
      setRemainingTime(remaining);
      
      if (remaining === 0) {
        setCooldownUntil(null);
        setFailedAttempts(0);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [cooldownUntil]);

  const handleVerify = async () => {
    if (cooldownUntil && Date.now() < cooldownUntil.getTime()) {
      toast({
        title: "Too many attempts",
        description: `Please wait ${remainingTime} seconds before trying again`,
        variant: "destructive",
      });
      return;
    }

    setIsVerifying(true);
    
    try {
      // Call Supabase edge function for real TOTP verification
      const { supabase } = await import("@/integrations/supabase/client");
      
      const { data, error } = await supabase.functions.invoke("verify-totp", {
        body: { code: totpCode },
      });

      if (error) {
        throw new Error(error.message || "Verification failed");
      }

      if (data?.valid) {
        toast({
          title: "Verification successful",
          description: "Proceeding with action",
        });
        setFailedAttempts(0);
        setTotpCode("");
        onSuccess();
        onOpenChange(false);
      } else {
        // Invalid code
        const newFailedAttempts = failedAttempts + 1;
        setFailedAttempts(newFailedAttempts);
        
        if (newFailedAttempts >= 3) {
          const cooldown = new Date(Date.now() + 300000); // 5 minutes
          setCooldownUntil(cooldown);
          toast({
            title: "Too many failed attempts",
            description: "Account locked for 5 minutes",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Invalid code",
            description: data?.message || `${3 - newFailedAttempts} attempts remaining`,
            variant: "destructive",
          });
        }
        setTotpCode("");
      }
    } catch (error) {
      console.error("TOTP verification error:", error);
      toast({
        title: "Verification failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const isCooldown = cooldownUntil && Date.now() < cooldownUntil.getTime();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <DialogTitle>Re-authenticate to Continue</DialogTitle>
          </div>
          <DialogDescription>
            This action requires additional verification: {actionDescription}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isCooldown && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Too many failed attempts. Please wait {remainingTime} seconds before trying again.
              </AlertDescription>
            </Alert>
          )}

          {failedAttempts > 0 && !isCooldown && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Invalid code. {3 - failedAttempts} attempts remaining.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="totp">Authentication Code (2FA)</Label>
            <Input
              id="totp"
              type="text"
              placeholder="Enter 6-digit code"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              maxLength={6}
              disabled={isVerifying || !!isCooldown}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              Enter the 6-digit code from your authenticator app
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleVerify}
              disabled={totpCode.length !== 6 || isVerifying || !!isCooldown}
              className="flex-1"
            >
              {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Verify & Continue
            </Button>
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isVerifying}
            >
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
