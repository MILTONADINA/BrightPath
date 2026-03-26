import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import SecurityIcon from "@mui/icons-material/Security";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/useToast";
import {
  fetchTwoFactorStatus as fetchTwoFactorStatusApi,
  enableTwoFactor as enableTwoFactorApi,
  disableTwoFactor as disableTwoFactorApi,
} from "@/lib/api/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

export default function TwoFactorSetup() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [verificationCode, setVerificationCode] = useState("");

  const { data: twoFactorStatus } = useQuery({
    queryKey: ["2fa-status"],
    queryFn: async () => {
      return await fetchTwoFactorStatusApi();
    },
  });

  const enableMutation = useMutation({
    mutationFn: async () => {
      return await enableTwoFactorApi();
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
      await disableTwoFactorApi();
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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <SecurityIcon sx={{ height: 32, width: 32 }} />
          Two-Factor Authentication
        </Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Add an extra layer of security to your account</Box>
      </div>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            2FA Status
            {(twoFactorStatus as { enabled?: boolean | null })?.enabled ? (
              <Badge variant="default" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CheckIcon sx={{ height: 12, width: 12 }} />
                Enabled
              </Badge>
            ) : (
              <Badge variant="secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CloseIcon sx={{ height: 12, width: 12 }} />
                Disabled
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Two-factor authentication adds an additional layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {!(twoFactorStatus as { enabled?: boolean | null })?.enabled ? (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="h3" sx={{ fontWeight: 500 }}>Enable Two-Factor Authentication</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  You'll need an authenticator app like Google Authenticator or Authy to complete setup.
                </Box>
              </Box>
              <Button onClick={() => enableMutation.mutate()}>
                Enable 2FA
              </Button>
            </>
          ) : (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div>
                  <Box component="h3" sx={{ fontWeight: 500, mb: 1 }}>Backup Codes</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
                    Save these backup codes in a safe place. You can use them to access your account if you lose your device.
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                    {((twoFactorStatus as { backup_codes?: string[] | null })?.backup_codes || []).map((code: string, idx: number) => (
                      <Box key={idx} sx={{  fontFamily: 'monospace' ,  fontSize: '0.875rem', p: 1, bgcolor: 'action.hover', borderRadius: 1  }}>
                        {code}
                      </Box>
                    ))}
                  </Box>
                </div>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Verification Code</Label>
                  <Input
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    maxLength={6}
                  />
                </Box>
              </Box>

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
    </Box>
  );
}
