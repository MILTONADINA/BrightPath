import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

export type OAuthProvider = "plaid" | "yodlee" | "teller" | "other";

interface OAuthTabContentProps {
  oauthProvider: OAuthProvider;
  setOauthProvider: (provider: OAuthProvider) => void;
}

export function OAuthTabContent({ oauthProvider, setOauthProvider }: OAuthTabContentProps) {
  return (
    <TabsContent value="oauth" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert>
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          Connect your bank account securely using OAuth. Your credentials are never stored - we use secure token-based access.
        </AlertDescription>
      </Alert>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="oauth-provider">OAuth Provider</Label>
        <Select value={oauthProvider} onValueChange={(v) => setOauthProvider(v as OAuthProvider)}>
          <SelectTrigger id="oauth-provider">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="plaid">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <span>Plaid</span>
                <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>Recommended</Badge>
              </Box>
            </SelectItem>
            <SelectItem value="yodlee">Yodlee</SelectItem>
            <SelectItem value="teller">Teller</SelectItem>
            <SelectItem value="other">Other Provider</SelectItem>
          </SelectContent>
        </Select>
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          {oauthProvider === "plaid" && "Plaid provides secure bank connections for thousands of financial institutions."}
          {oauthProvider === "yodlee" && "Yodlee offers comprehensive financial data aggregation services."}
          {oauthProvider === "teller" && "Teller provides direct bank API connections for select institutions."}
          {oauthProvider === "other" && "Custom OAuth provider integration."}
        </Box>
      </Box>

      {oauthProvider === "plaid" && (
        <Alert>
          <CheckCircleIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontWeight: 500 }}>Plaid Features:</Box>
              <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <li>Secure OAuth-based connection</li>
                <li>Automatic transaction syncing</li>
                <li>Real-time balance updates</li>
                <li>Support for 11,000+ financial institutions</li>
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                Note: Plaid integration requires API credentials to be configured by your administrator.
              </Box>
            </Box>
          </AlertDescription>
        </Alert>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, bgcolor: 'grey.100', borderRadius: 2 }}>
        <OpenInNewIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          You'll be redirected to your bank's secure login page to authorize the connection.
        </Box>
      </Box>
    </TabsContent>
  );
}
