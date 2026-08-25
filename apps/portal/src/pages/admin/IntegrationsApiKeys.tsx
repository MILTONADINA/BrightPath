/**
 * API Keys Card
 * Extracted from Integrations.tsx
 */

import VpnKeyIcon from "@mui/icons-material/VpnKey";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { APIKeyAvailabilityNotice } from "@/components/integrations/APIKeyAvailabilityNotice";

interface APIKey {
  id: string;
  name: string;
  key_prefix: string;
  is_active: boolean;
  expires_at?: string | null;
}

interface ApiKeysCardProps {
  apiKeys: APIKey[] | undefined;
  isLoading: boolean;
  isRegenerating: string | null;
  issuanceAvailable: boolean;
  enforcementNotes?: string[];
  onRegenerateKey: (keyType: "production" | "test") => void;
}

export function ApiKeysCard({ apiKeys, isLoading, isRegenerating, issuanceAvailable, enforcementNotes, onRegenerateKey }: ApiKeysCardProps) {
  const productionKey = apiKeys?.find((k) => k.name.toLowerCase().includes("production") && k.is_active);
  const testKey = apiKeys?.find((k) => k.name.toLowerCase().includes("test") && k.is_active);

  return (
    <FeatureGate featureKey="api_access">
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <VpnKeyIcon sx={{ height: 20, width: 20 }} />
            API Keys
          </CardTitle>
          <CardDescription>
            Review legacy records; API-key authentication is not active
          </CardDescription>
        </CardHeader>
        <CardContent>
          <APIKeyAvailabilityNotice notes={enforcementNotes} />
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
              <LoadingSpinner />
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box>
                  <Box component="h4" sx={{ fontWeight: 500 }}>Production API Key</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                    {productionKey ? `Stored record: ${productionKey.key_prefix}••••••••` : "No stored production record"}
                  </Box>
                  {productionKey?.expires_at && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      Expires: {new Date(productionKey.expires_at).toLocaleDateString()}
                    </Box>
                  )}
                </Box>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRegenerateKey("production")}
                  disabled={!issuanceAvailable || isRegenerating === "production"}
                  title={!issuanceAvailable ? "Unavailable until API-key authentication is implemented" : undefined}
                >
                  {isRegenerating === "production" ? "Regenerating..." : issuanceAvailable ? "Regenerate" : "Unavailable"}
                </Button>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box>
                  <Box component="h4" sx={{ fontWeight: 500 }}>Test API Key</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                    {testKey ? `Stored record: ${testKey.key_prefix}••••••••` : "No stored test record"}
                  </Box>
                  {testKey?.expires_at && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      Expires: {new Date(testKey.expires_at).toLocaleDateString()}
                    </Box>
                  )}
                </Box>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRegenerateKey("test")}
                  disabled={!issuanceAvailable || isRegenerating === "test"}
                  title={!issuanceAvailable ? "Unavailable until API-key authentication is implemented" : undefined}
                >
                  {isRegenerating === "test" ? "Regenerating..." : issuanceAvailable ? "Regenerate" : "Unavailable"}
                </Button>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </FeatureGate>
  );
}
