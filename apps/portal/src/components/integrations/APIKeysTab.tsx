import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAPIKeys } from "@/hooks/useAPIKeys";
import { formatDistanceToNow } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";
import { APIKeyAvailabilityNotice } from "./APIKeyAvailabilityNotice";

export function APIKeysTab() {
  const {
    apiKeys,
    isLoading,
    error,
    refetch,
    enforcement,
    revokeAPIKey,
  } = useAPIKeys();

  if (error) {
    return <ErrorState error={error} title="API-key records unavailable" retry={() => void refetch()} />;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>API Keys</CardTitle>
              <CardDescription>
                Review legacy API-key records; none authenticate requests
              </CardDescription>
            </Box>
            <Button disabled title="Unavailable until API-key authentication is implemented">
              <AddIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
              Issuance unavailable
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <APIKeyAvailabilityNotice notes={enforcement?.notes} />
          {isLoading ? (
            <Box>Loading API keys...</Box>
          ) : apiKeys && apiKeys.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {apiKeys.map((key) => (
                <Box key={key.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <VpnKeyIcon sx={{ height: '1.25rem', width: '1.25rem', color: 'text.secondary' }} />
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{key.name}</Box>
                        <Badge variant="outline">
                          {key.status === "revoked" ? "Revoked record" : "Stored only"}
                        </Badge>
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {key.key_prefix}••••••••
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Created {formatDistanceToNow(new Date(key.created_at), { addSuffix: true })}
                        {' • API usage is not tracked'}
                      </Box>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => revokeAPIKey(key.id)}
                      disabled={!key.is_active}
                    >
                      <DeleteIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <VpnKeyIcon sx={{ height: '3rem', width: '3rem', mx: 'auto', mb: 1, opacity: 0.5 }} />
              <p>No stored API-key records</p>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Issuance remains unavailable until the backend authenticates API keys.</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
