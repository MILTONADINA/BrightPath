/**
 * API Keys Management
 * Platform Admin - Manage API keys for third-party integrations
 */

import CircularProgress from "@mui/material/CircularProgress";
import KeyIcon from "@mui/icons-material/Key";
import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  useApiKeys,
} from "@/hooks/usePlatformSettings";
import { APIKeyAvailabilityNotice } from "@/components/integrations/APIKeyAvailabilityNotice";

import Box from "@mui/material/Box";

export default function ApiKeysManagement() {
  const { data: apiKeys, isLoading, error, refetch } = useApiKeys();

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }

  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Platform API-key records unavailable"
        message="BrightPath could not load the stored records."
        retry={() => void refetch()}
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>API Keys</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Review metadata-only records; none authenticate platform requests
            </Box>
          </div>
          <Button disabled title="Unavailable until API-key authentication is implemented">
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Issuance unavailable
          </Button>
        </Box>

        <APIKeyAvailabilityNotice />

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stored Records</CardTitle>
              <KeyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{apiKeys?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Not Accepted for Auth</CardTitle>
              <KeyIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>
                {apiKeys?.filter((k) => !k.authenticates_requests).length || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Revoked Records</CardTitle>
              <KeyIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {apiKeys?.filter((k) => !k.is_active).length || 0}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Keys Table */}
        <Card>
          <CardHeader>
            <CardTitle>API Keys</CardTitle>
            <CardDescription>Metadata retained for review and deletion</CardDescription>
          </CardHeader>
          <CardContent>
            {apiKeys && apiKeys.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Key</TableHead>
                    <TableHead>Permissions</TableHead>
                    <TableHead>Authentication</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apiKeys.map((key) => (
                    <TableRow key={key.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{key.name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {key.key_prefix}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          {key.permissions.map((p) => (
                            <Badge key={p} variant="outline" sx={{ fontSize: '0.75rem' }}>
                              {p}
                            </Badge>
                          ))}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {key.is_active ? "Not accepted" : "Revoked record"}
                        </Badge>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {formatDistanceToNow(new Date(key.created_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right', color: 'text.secondary' }}>Read only</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <KeyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <p>No stored API-key records</p>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>Issuance is unavailable until request authentication is implemented.</Box>
              </Box>
            )}
          </CardContent>
        </Card>

      </Box>
    </DashboardLayout>
  );
}
