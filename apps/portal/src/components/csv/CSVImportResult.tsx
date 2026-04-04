/**
 * CSV Import Result Display
 * Shows import results including success count, errors, and credentials
 */

import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";

interface LocalImportResult {
  success: number;
  failed: number;
  errors: string[];
  credentials?: Array<{
    email: string;
    name: string;
    temporaryPassword: string;
  }>;
}

interface CSVImportResultProps {
  result: LocalImportResult;
}

export function CSVImportResult({ result }: CSVImportResultProps) {
  return (
    <Alert sx={{ py: 1 }}>
      <AlertDescription>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CheckCircleIcon sx={{ width: 14, height: 14, color: 'success.main' }} />
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              {result.success} imported
            </Box>
          </Box>
          {result.failed > 0 && (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CancelIcon sx={{ width: 14, height: 14, color: 'error.main' }} />
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  {result.failed} failed
                </Box>
              </Box>
              <ScrollArea sx={{ height: 96, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', p: 0.75, mt: 0.5 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  {result.errors.map((error, i) => (
                    <Box component="p"
                      key={`${i}-${error.substring(0, 10)}`}
                      sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace', lineHeight: 1.25 }}
                    >
                      {error}
                    </Box>
                  ))}
                </Box>
              </ScrollArea>
            </>
          )}
          {Array.isArray(result.credentials) &&
            result.credentials.length > 0 && (
              <Box sx={{ mt: 1 }}>
                <Box component="p" sx={{ fontSize: '0.75rem', fontWeight: 500 }}>
                  Temporary credentials
                </Box>
                <ScrollArea sx={{ height: 80, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', p: 0.5, mt: 0.5 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    {result.credentials.map((c) => (
                      <Box component="p"
                        key={c.email}
                        sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace', lineHeight: 1.25 }}
                      >
                        {c.name} — {c.email}: {c.temporaryPassword}
                      </Box>
                    ))}
                  </Box>
                </ScrollArea>
              </Box>
            )}
        </Box>
      </AlertDescription>
    </Alert>
  );
}
