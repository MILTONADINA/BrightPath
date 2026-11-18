import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import SecurityIcon from "@mui/icons-material/Security";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { format } from 'date-fns';
import { Box } from "@mui/material";
import type { Consent } from '@/lib/api/consent';

interface ConsentTogglesProps {
  consents: Consent[];
  getConsentValue: (type: string) => boolean;
  updateConsent: (consentType: string, granted: boolean) => void;
  requestDataExport: () => void;
  dataExportRequested: boolean;
  onErasureClick: () => void;
}

export function ConsentToggles({
  consents,
  getConsentValue,
  updateConsent,
  requestDataExport,
  dataExportRequested,
  onErasureClick,
}: ConsentTogglesProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SecurityIcon sx={{ height: 20, width: 20 }} />
          <CardTitle>Data Processing Consent</CardTitle>
        </Box>
        <CardDescription>
          Manage how your personal data is processed and stored
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Alert>
          <InfoIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Some consents are required for the service to function. Optional consents can be withdrawn at any time.
          </AlertDescription>
        </Alert>

        {/* Required Consents */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>Required Consents</Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Label htmlFor="data_processing">Data Processing</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Process your personal data for educational services
              </Box>
              {getConsentValue('data_processing') && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Granted: {format(new Date(consents.find(c => c.consent_type === 'data_processing')?.granted_at || ''), 'PPP')}
                </Box>
              )}
            </Box>
            <Switch
              id="data_processing"
              checked={true}
              disabled
              aria-describedby="data_processing_desc"
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Label htmlFor="data_storage">Data Storage</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Store your data securely in our systems
              </Box>
            </Box>
            <Switch
              id="data_storage"
              checked={true}
              disabled
            />
          </Box>
        </Box>

        <Separator />

        {/* Optional Consents */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>Optional Consents</Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Label htmlFor="marketing">Marketing Communications</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Receive updates about new features and services
              </Box>
            </Box>
            <Switch
              id="marketing"
              checked={getConsentValue('marketing')}
              onCheckedChange={(checked) => updateConsent('marketing', checked)}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Label htmlFor="analytics">Analytics &amp; Performance</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Help us improve by sharing anonymous usage data
              </Box>
            </Box>
            <Switch
              id="analytics"
              checked={getConsentValue('analytics')}
              onCheckedChange={(checked) => updateConsent('analytics', checked)}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Label htmlFor="third_party_sharing">Third-Party Sharing</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Share data with educational partners (e.g., exam boards)
              </Box>
            </Box>
            <Switch
              id="third_party_sharing"
              checked={getConsentValue('third_party_sharing')}
              onCheckedChange={(checked) => updateConsent('third_party_sharing', checked)}
            />
          </Box>
        </Box>

        <Separator />

        {/* Data Rights */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>Your Data Rights</Box>

          <Box sx={{ display: 'grid', gap: 1.5 }}>
            <Button
              variant="outline"
              sx={{ justifyContent: 'flex-start' }}
              onClick={requestDataExport}
              disabled={dataExportRequested}
            >
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {dataExportRequested ? 'Export Requested' : 'Download My Data'}
            </Button>

            <Button
              variant="destructive"
              sx={{ justifyContent: 'flex-start' }}
              onClick={onErasureClick}
            >
              <DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Request Data Deletion
            </Button>
          </Box>

          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Your school reviews each deletion request before anything is deleted. Attendance, grades and payment records are kept.
            </AlertDescription>
          </Alert>
        </Box>
      </CardContent>
    </Card>
  );
}
