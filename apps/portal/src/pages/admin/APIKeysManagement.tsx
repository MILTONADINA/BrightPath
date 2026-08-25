/**
 * API Keys Management
 * Manage API credentials for external integrations
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AddIcon from "@mui/icons-material/Add";
import KeyIcon from "@mui/icons-material/Key";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { IconButton, Tooltip } from "@mui/material";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RevokeAPIKeyDialog } from "./APIKeyDialogs";
import { useAPIKeys } from "@/hooks/useAPIKeys";
import { format } from "date-fns";

import Box from "@mui/material/Box";
import { APIKeyAvailabilityNotice } from "@/components/integrations/APIKeyAvailabilityNotice";

export default function APIKeysManagement() {
  const [revokeKeyId, setRevokeKeyId] = useState<string | null>(null);

  const {
    apiKeys,
    isLoading,
    revokeAPIKey,
    error,
    refetch,
    enforcement,
  } = useAPIKeys();

  const handleRevoke = () => {
    if (revokeKeyId) {
      revokeAPIKey(revokeKeyId);
      setRevokeKeyId(null);
    }
  };


  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="API-key records unavailable"
        message="BrightPath could not load the stored records or their enforcement status."
        retry={() => void refetch()}
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="API Keys"
        description="Review legacy API-key records; no key currently authenticates requests"
      />

      <APIKeyAvailabilityNotice notes={enforcement?.notes} />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stored Records</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{apiKeys?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Not Accepted for Auth</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {apiKeys?.filter((k) => k.status !== "revoked").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>Revoked Records</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>
              {apiKeys?.filter((k) => !k.is_active).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button disabled aria-label="API-key issuance unavailable" title="Unavailable until API-key authentication is implemented">
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Issuance unavailable
        </Button>
      </Box>

      {/* API Keys Table */}
      <Card>
        <CardHeader>
          <CardTitle>API Keys</CardTitle>
          <CardDescription>Stored metadata retained for review and revocation</CardDescription>
        </CardHeader>
        <CardContent>
          {apiKeys && apiKeys.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Key Prefix</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Recorded Limit</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Authentication</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apiKeys.map((key) => (
                  <TableRow key={key.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{key.name}</TableCell>
                    <TableCell>
                      <code sx={{ px: 1, py: 0.5, bgcolor: 'grey.100', borderRadius: 1, fontSize: '0.875rem' }}>
                        {key.key_prefix}...
                      </code>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, maxWidth: '150px' }}>
                        {key.permissions.slice(0, 2).map((perm) => (
                          <Badge key={perm} variant="outline" sx={{ fontSize: '0.75rem' }}>
                            {perm.split(":")[0]}
                          </Badge>
                        ))}
                        {key.permissions.length > 2 && (
                          <Badge variant="secondary" sx={{ fontSize: '0.75rem' }}>
                            +{key.permissions.length - 2}
                          </Badge>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{key.rate_limit}/min</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant="outline">
                        {key.status === "revoked" ? "Revoked record" : "Not accepted"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(key.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {key.is_active && (
                        <Tooltip title="Revoke Key">
                          <IconButton
                            size="small"
                            onClick={() => setRevokeKeyId(key.id)}
                            aria-label="Revoke key"
                            color="error"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={KeyIcon}
              title="No stored API-key records"
              description="Issuance is unavailable until the backend authenticates and enforces API keys."
            />
          )}
        </CardContent>
      </Card>

      {/* Revoke Confirmation */}
      <RevokeAPIKeyDialog
        revokeKeyId={revokeKeyId}
        onClose={() => setRevokeKeyId(null)}
        onRevoke={handleRevoke}
      />
    </Box>
  );
}
