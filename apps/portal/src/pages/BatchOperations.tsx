import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CloseIcon from "@mui/icons-material/Close";
import StorageIcon from "@mui/icons-material/Storage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useBatchOperations } from "@/hooks/useBatchOperations";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { toBatchOperationRow } from "@/pages/batchOperationRow";

export default function BatchOperations() {
  const { operations: apiOperations, isLoading, error, refetch, cancelBatchOperation } = useBatchOperations();
  const operations = apiOperations?.map(toBatchOperationRow);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="secondary">Completed</Badge>;
      case "processing":
        return <Badge sx={{ bgcolor: 'primary.main' }}>Processing</Badge>;
      case "failed":
        return <Badge variant="destructive">Failed</Badge>;
      case "cancelled":
        return <Badge variant="outline">Cancelled</Badge>;
      default:
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  // INV-TRUTH-001: a failed batch-operation read is not an empty operation history.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); }} />;

  return (
    <Box sx={{ maxWidth: '72rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: 4 }}>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <StorageIcon sx={{ height: 32, width: 32 }} />
          Batch Operations
        </Box>
        <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
          Monitor and manage bulk data operations
        </Box>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Active &amp; Recent Operations</CardTitle>
          <CardDescription>
            Track the progress of batch operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ fontSize: '1.25rem' }}>Loading batch operations...</Box>
          ) : operations && operations.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {operations.map((op) => {
                const progress = (op.processed_records / op.total_records) * 100;

                return (
                  <Box key={op.id} sx={{ p: 3, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 2, gap: 2 }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                          <Box component="p" sx={{ fontSize: '1rem', fontWeight: 500, textTransform: 'capitalize' }}>
                            {op.operation_type} {op.entity_type}
                          </Box>
                          {getStatusBadge(op.status)}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {op.processed_records} of {op.total_records} records processed
                          {op.failed_records > 0 && ` • ${op.failed_records} failed`}
                        </Box>
                        {op.created_at && (
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                            Started {formatDistanceToNow(new Date(op.created_at), { addSuffix: true })}
                          </Box>
                        )}
                      </Box>
                      {(op.status === "pending" || op.status === "processing") && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => cancelBatchOperation(op.id)}
                          sx={{ minHeight: '36px' }}
                        >
                          <CloseIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          Cancel
                        </Button>
                      )}
                    </Box>

                    {op.status === "processing" && (
                      <Progress value={progress} sx={{ height: 8 }} />
                    )}
                  </Box>
                );
              })}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <StorageIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
              <Box component="p" sx={{ fontSize: '1rem' }}>No batch operations</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Batch operations will appear here</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
