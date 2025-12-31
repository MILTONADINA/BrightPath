import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import SecurityIcon from "@mui/icons-material/Security";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export default function TwoFactorSetup() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [verificationCode, setVerificationCode] = useState("");

  const { data: twoFactorStatus } = useQuery({
    queryKey: ["2fa-status"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        // Return null for unauthenticated users - query will handle gracefully
        return null;
      }

      const { data, error } = await supabase
        .from("user_2fa")
        .select("id, user_id, enabled, secret, backup_codes, created_at, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
  });

  const enableMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to enable two-factor authentication.",
          variant: "destructive",
        });
        throw new Error("Not authenticated");
      }

      // Generate a random secret (in production, use proper TOTP library)
      const secret = Math.random().toString(36).substring(2, 15);
      const backupCodes = Array.from({ length: 6 }, () =>
        Math.random().toString(36).substring(2, 10).toUpperCase()
      );

      const { data, error } = await supabase
        .from("user_2fa")
        .upsert({
          user_id: user.id,
          enabled: true,
          secret,
          backup_codes: backupCodes,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["2fa-status"] });
      toast({ title: "Two-factor authentication enabled" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error enabling 2FA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const disableMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to disable two-factor authentication.",
          variant: "destructive",
        });
        throw new Error("Not authenticated");
      }

      const { error } = await supabase
        .from("user_2fa")
        .update({ enabled: false })
        .eq("user_id", user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["2fa-status"] });
      toast({ title: "Two-factor authentication disabled" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error disabling 2FA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <SecurityIcon className="h-8 w-8" />
          Two-Factor Authentication
        </h1>
        <p className="text-muted-foreground">Add an extra layer of security to your account</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            2FA Status
            {(twoFactorStatus as { enabled?: boolean | null })?.enabled ? (
              <Badge variant="default" className="flex items-center gap-1">
                <CheckIcon className="h-3 w-3" />
                Enabled
              </Badge>
            ) : (
              <Badge variant="secondary" className="flex items-center gap-1">
                <CloseIcon className="h-3 w-3" />
                Disabled
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Two-factor authentication adds an additional layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!(twoFactorStatus as { enabled?: boolean | null })?.enabled ? (
            <>
              <div className="space-y-2">
                <h3 className="font-medium">Enable Two-Factor Authentication</h3>
                <p className="text-sm text-muted-foreground">
                  You'll need an authenticator app like Google Authenticator or Authy to complete setup.
                </p>
              </div>
              <Button onClick={() => enableMutation.mutate()}>
                Enable 2FA
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium mb-2">Backup Codes</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Save these backup codes in a safe place. You can use them to access your account if you lose your device.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {((twoFactorStatus as { backup_codes?: string[] | null })?.backup_codes || []).map((code: string, idx: number) => (
                      <div key={idx} className="font-mono text-sm p-2 bg-muted rounded">
                        {code}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Verification Code</Label>
                  <Input
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    maxLength={6}
                  />
                </div>
              </div>

              <Button
                variant="destructive"
                onClick={() => disableMutation.mutate()}
              >
                Disable 2FA
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
