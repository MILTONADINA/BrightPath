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
  onRegenerateKey: (keyType: "production" | "test") => void;
}

export function ApiKeysCard({ apiKeys, isLoading, isRegenerating, onRegenerateKey }: ApiKeysCardProps) {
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
            Manage API keys for external integrations
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                    {productionKey ? `${productionKey.key_prefix}••••••••` : "No production key"}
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
                  disabled={isRegenerating === "production"}
                >
                  {isRegenerating === "production" ? "Regenerating..." : "Regenerate"}
                </Button>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box>
                  <Box component="h4" sx={{ fontWeight: 500 }}>Test API Key</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                    {testKey ? `${testKey.key_prefix}••••••••` : "No test key"}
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
                  disabled={isRegenerating === "test"}
                >
                  {isRegenerating === "test" ? "Regenerating..." : "Regenerate"}
                </Button>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </FeatureGate>
  );
}
