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
import { useMFA } from "@/hooks/useMFA";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function MFASetup() {
  const { methods, setupMFA, verifyMFA, removeMFA, isSettingUp, isVerifying } = useMFA();
  const [verificationCode, setVerificationCode] = useState("");
  const [pendingMethodId, setPendingMethodId] = useState<string | null>(null);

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
        setPendingMethodId(data.id);
      },
    });
  };

  const handleVerify = () => {
    if (pendingMethodId && verificationCode) {
      verifyMFA({ id: pendingMethodId, code: verificationCode }, {
        onSuccess: () => {
          setVerificationCode("");
          setPendingMethodId(null);
        },
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <SecurityIcon className="h-6 w-6 text-primary" />
            <div>
              <CardTitle>Multi-Factor Authentication</CardTitle>
              <CardDescription>
                Add an extra layer of security to your account
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Active Methods */}
          {methods.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium">Active Methods</h3>
              {methods.map((method) => {
                const config = methodConfig[method.method];
                const Icon = config.icon;
                return (
                  <div
                    key={method.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{config.label}</p>
                        {method.is_verified ? (
                          <Badge variant="secondary" className="mt-1">
                            <CheckIcon className="h-3 w-3 mr-1" />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="mt-1">
                            Pending Verification
                          </Badge>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeMFA(method.id)}
                    >
                      <CloseIcon className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add New Method */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Add New Method</h3>
            <div className="grid gap-3">
              {(Object.keys(methodConfig) as Array<keyof typeof methodConfig>).map((method) => {
                const config = methodConfig[method];
                const Icon = config.icon;
                const alreadyActive = methods.some(m => m.method === method);

                return (
                  <Dialog key={method}>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        className="justify-start"
                        disabled={alreadyActive || isSettingUp}
                        onClick={() => handleSetup(method)}
                      >
                        <Icon className="mr-2 h-4 w-4" />
                        <div className="text-left flex-1">
                          <div className="font-medium">{config.label}</div>
                          <div className="text-xs text-muted-foreground">
                            {config.description}
                          </div>
                        </div>
                        {alreadyActive && <CheckIcon className="h-4 w-4 text-green-600" />}
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Verify {config.label}</DialogTitle>
                        <DialogDescription>
                          Enter the verification code to activate this MFA method
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        {method === 'totp' && (
                          <div className="p-4 border rounded-lg bg-muted">
                            <p className="text-sm mb-2">Scan this QR code with your authenticator app:</p>
                            <div className="bg-card p-4 rounded inline-block border">
                              {/* QR code would go here */}
                              <div className="w-48 h-48 bg-muted flex items-center justify-center">
                                QR Code
                              </div>
                            </div>
                          </div>
                        )}
                        <div className="space-y-2">
                          <Label htmlFor="code">Verification Code</Label>
                          <Input
                            id="code"
                            placeholder="Enter 6-digit code"
                            value={verificationCode}
                            onChange={(e) => setVerificationCode(e.target.value)}
                            maxLength={6}
                          />
                        </div>
                        <Button
                          onClick={handleVerify}
                          disabled={verificationCode.length !== 6 || isVerifying}
                          className="w-full"
                        >
                          {isVerifying && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                          Verify
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
