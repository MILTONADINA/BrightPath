import { useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { MFAMethod } from '@/lib/api/sessions';

interface Props {
  enrollment: MFAMethod;
  busy: boolean;
  onVerify: (code: string) => Promise<void>;
  onCancel: () => Promise<void>;
}

export function MFAEnrollmentCompletion({ enrollment, busy, onVerify, onCancel }: Props) {
  const [code, setCode] = useState('');
  return (
    <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Finish multi-factor authentication</CardTitle>
        <CardDescription>
          Save the recovery codes, then verify your authenticator before continuing.
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {enrollment.qrCode && (
          <Box
            component="img"
            src={enrollment.qrCode}
            alt="Authenticator QR code"
            sx={{ width: 220, maxWidth: '100%', mx: 'auto' }}
          />
        )}
        {enrollment.secret && (
          <Alert>
            <AlertDescription>
              Manual setup key: <Box component="code">{enrollment.secret}</Box>
            </AlertDescription>
          </Alert>
        )}
        <Box>
          <Label>One-time recovery codes</Label>
          <Box component="ul" sx={{ columns: { sm: 2 }, fontFamily: 'monospace', pl: 3 }}>
            {(enrollment.backupCodes ?? []).map((backupCode) => (
              <li key={backupCode}>{backupCode}</li>
            ))}
          </Box>
        </Box>
        <Box>
          <Label htmlFor="mfa-verification-code">Authenticator code</Label>
          <Input
            id="mfa-verification-code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
          />
        </Box>
        <Button disabled={busy || code.length !== 6} onClick={() => void onVerify(code)}>
          {busy && <CircularProgress size={16} sx={{ mr: 1 }} />} Verify &amp; Continue
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void onCancel()}>
          Cancel MFA enrollment
        </Button>
      </CardContent>
    </Card>
  );
}
