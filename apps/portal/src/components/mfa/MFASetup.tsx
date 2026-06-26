/**
 * MFA Setup Component
 * Allows admins to configure multi-factor authentication
 */

import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import MailIcon from "@mui/icons-material/Mail";
import SecurityIcon from "@mui/icons-material/Security";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useMFA, type MFAMethod } from "@/hooks/useMFA";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Box } from "@mui/material";

export function MFASetup() {
  const { methods, setupMFA, verifyMFA, removeMFA, isSettingUp, isVerifying } = useMFA();
  const [verificationCode, setVerificationCode] = useState("");
  const [pendingMethodId, setPendingMethodId] = useState<string | null>(null);
  const [setupData, setSetupData] = useState<{ secret?: string; qrCode?: string } | null>(null);

  const methodConfig = {
    totp: {
      icon: VpnKeyIcon,
      label: "Authenticator App",
      description: "Use Google Authenticator or similar apps",
    },
    sms: {
      icon: SmartphoneIcon,
      label: "SMS",
      description: "Receive codes via text message",
    },
    email: {
      icon: MailIcon,
      label: "Email",
      description: "Receive codes via email",
    },
  };

  const handleSetup = (method: 'totp' | 'sms' | 'email') => {
    setupMFA({ method }, {
      onSuccess: (data: unknown) => {
        const enrolled = data as MFAMethod;
        setPendingMethodId(enrolled.id);
        setSetupData({ secret: enrolled.secret, qrCode: enrolled.qrCode });
      },
    });
  };

  const handleVerify = () => {
    if (pendingMethodId && verificationCode) {
      verifyMFA({ id: pendingMethodId, code: verificationCode }, {
        onSuccess: () => {
          setVerificationCode("");
          setPendingMethodId(null);
          setSetupData(null);
        },
      });
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <SecurityIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
            <div>
              <CardTitle>Multi-Factor Authentication</CardTitle>
              <CardDescription>
                Add an extra layer of security to your account
              </CardDescription>
            </div>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Active Methods */}
          {methods.length > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Methods</Box>
              {methods.map((method) => {
                const config = methodConfig[method.method];
                const Icon = config.icon;
                return (
                  <Box
                    key={method.id}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Icon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{config.label}</Box>
                        {method.is_verified ? (
                          <Badge variant="secondary" sx={{ mt: 0.5 }}>
                            <CheckIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="outline" sx={{ mt: 0.5 }}>
                            Pending Verification
                          </Badge>
                        )}
                      </div>
                    </Box>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeMFA(method.id)}
                      aria-label={`Remove ${config.label}`}
                    >
                      <CloseIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                  </Box>
                );
              })}
            </Box>
          )}

          {/* Add New Method */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Add New Method</Box>
            <Box sx={{ display: 'grid', gap: 1.5 }}>
              {(Object.keys(methodConfig) as Array<keyof typeof methodConfig>).map((method) => {
                const config = methodConfig[method];
                const Icon = config.icon;
                const alreadyActive = methods.some(m => m.method === method);

                return (
                  <Dialog key={method}>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        sx={{ justifyContent: 'flex-start' }}
                        disabled={alreadyActive || isSettingUp}
                        onClick={() => handleSetup(method)}
                      >
                        <Icon sx={{ mr: 1, height: 16, width: 16 }} />
                        <Box sx={{ textAlign: 'left', flex: 1 }}>
                          <Box sx={{ fontWeight: 500 }}>{config.label}</Box>
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {config.description}
                          </Box>
                        </Box>
                        {alreadyActive && <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} />}
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Verify {config.label}</DialogTitle>
                        <DialogDescription>
                          Enter the verification code to activate this MFA method
                        </DialogDescription>
                      </DialogHeader>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
                        {method === 'totp' && (
                          <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'grey.100' }}>
                            <Box component="p" sx={{ fontSize: '0.875rem', mb: 1 }}>Scan this QR code with your authenticator app:</Box>
                            <Box sx={{ p: 2, borderRadius: 1, display: 'inline-block', border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
                              {setupData?.qrCode ? (
                                <Box
                                  component="img"
                                  src={setupData.qrCode}
                                  alt="MFA QR code"
                                  sx={{ width: 192, height: 192, display: 'block' }}
                                />
                              ) : (
                                <Box sx={{ width: 192, height: 192, bgcolor: 'grey.100', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <CircularProgress size={24} />
                                </Box>
                              )}
                            </Box>
                            {setupData?.secret && (
                              <Box sx={{ mt: 1.5 }}>
                                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5 }}>
                                  Or enter this key manually:
                                </Box>
                                <Box
                                  component="code"
                                  sx={{ fontFamily: 'monospace', fontSize: '0.8125rem', wordBreak: 'break-all', userSelect: 'all' }}
                                >
                                  {setupData.secret}
                                </Box>
                              </Box>
                            )}
                          </Box>
                        )}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Label htmlFor="code">Verification Code</Label>
                          <Input
                            id="code"
                            placeholder="Enter 6-digit code"
                            value={verificationCode}
                            onChange={(e) => setVerificationCode(e.target.value)}
                            maxLength={6}
                          />
                        </Box>
                        <Button
                          onClick={handleVerify}
                          disabled={verificationCode.length !== 6 || isVerifying}
                          sx={{ width: '100%' }}
                        >
                          {isVerifying && <CircularProgress size={16} sx={{ mr: 1 }} />}
                          Verify
                        </Button>
                      </Box>
                    </DialogContent>
                  </Dialog>
                );
              })}
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
