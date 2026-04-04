import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { UseFormRegister, FieldErrors } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

interface TestResult {
  success: boolean;
  message: string;
  timestamp: string;
  dkimValid?: boolean;
  spfValid?: boolean;
}

interface EmailFormFields {
  smtpHost: string;
  smtpPort: string;
  smtpUsername: string;
  smtpPassword: string;
  fromEmail: string;
  fromName: string;
  testEmail: string;
  testSubject: string;
  testMessage: string;
}

interface EmailTestSectionProps {
  register: UseFormRegister<EmailFormFields>;
  errors: FieldErrors<EmailFormFields>;
  testResult: TestResult | null;
  isTesting: boolean;
  isSaving: boolean;
  onTest: () => void;
}

export function EmailTestSection({
  register,
  errors,
  testResult,
  isTesting,
  isSaving,
  onTest,
}: EmailTestSectionProps) {
  return (
    <>
      <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="h4" sx={{ fontWeight: 500 }}>Test Your Setup</Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="testEmail">Test Email Address *</Label>
          <Input
            id="testEmail"
            {...register("testEmail")}
            type="email"
            placeholder="your-email@example.com"
            aria-invalid={!!errors.testEmail}
          />
          {errors.testEmail && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.testEmail.message}</Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="testSubject">Subject *</Label>
          <Input
            id="testSubject"
            {...register("testSubject")}
            aria-invalid={!!errors.testSubject}
          />
          {errors.testSubject && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.testSubject.message}</Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="testMessage">Message *</Label>
          <Textarea
            id="testMessage"
            {...register("testMessage")}
            rows={3}
            aria-invalid={!!errors.testMessage}
          />
          {errors.testMessage && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.testMessage.message}</Box>
          )}
        </Box>
      </Box>

      {testResult && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Alert variant={testResult.success ? "default" : "destructive"}>
            {testResult.success ? (
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            ) : (
              <CancelIcon sx={{ height: 16, width: 16 }} />
            )}
            <AlertDescription>
              {testResult.message}
              <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', mt: 0.5, opacity: 0.7 }}>
                {new Date(testResult.timestamp).toLocaleString()}
              </Box>
            </AlertDescription>
          </Alert>

          {testResult.success && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
              <Alert variant={testResult.dkimValid ? "default" : "destructive"}>
                <AlertDescription sx={{ fontSize: '0.75rem' }}>
                  DKIM: {testResult.dkimValid ? "Valid" : "Not configured"}
                </AlertDescription>
              </Alert>
              <Alert variant={testResult.spfValid ? "default" : "destructive"}>
                <AlertDescription sx={{ fontSize: '0.75rem' }}>
                  SPF: {testResult.spfValid ? "Valid" : "Not configured"}
                </AlertDescription>
              </Alert>
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
        <Button
          type="button"
          variant="outline"
          onClick={onTest}
          disabled={isTesting}
        >
          {isTesting && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
          Send Test Email
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
          Save Settings
        </Button>
      </Box>
    </>
  );
}
