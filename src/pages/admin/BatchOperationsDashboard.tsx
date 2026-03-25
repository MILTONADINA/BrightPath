/**
 * Batch Operations Dashboard
 * View and manage batch operations
 */

import BatchPredictionIcon from "@mui/icons-material/BatchPrediction";
import { ErrorState } from "@/components/shared/ErrorState";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { useBatchOperations } from "@/hooks/useBatchOperations";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface BatchOperation { id: string; operation_type: string; entity_type: string; total_records: number; processed_records?: number; failed_records?: number; status: string; created_at: string; started_at?: string; completed_at?: string }

export default function BatchOperationsDashboard() {
  const { t } = useTranslation('pages');
  const { operations, isLoading, cancelBatchOperation, error } = useBatchOperations();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedOps = (operations || []) as BatchOperation[];
  const running = typedOps.filter(o => o.status === "processing" || o.status === "pending");
  const completed = typedOps.filter(o => o.status === "completed");
  const failed = typedOps.filter(o => o.status === "failed");

  const statusColors: Record<string, string> = { pending: "bg-gray-100 text-gray-800", processing: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", failed: "bg-red-100 text-red-800", cancelled: "bg-yellow-100 text-yellow-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Batch Operations" description="View and manage batch operations" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Operations</CardTitle>
            <BatchPredictionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedOps.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Running</CardTitle>
            <PlayArrowIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{running.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completed.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failed</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{failed.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Operations</CardTitle><CardDescription>{typedOps.length} operations</CardDescription></CardHeader>
        <CardContent>
          {typedOps.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Created</TableHead><TableHead>Type</TableHead><TableHead>Entity</TableHead><TableHead sx={{ textAlign: 'center' }}>Progress</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedOps.slice(0, 20).map((op) => {
                  const progress = op.total_records ? ((op.processed_records || 0) / op.total_records) * 100 : 0;
                  return (
                    <TableRow key={op.id}>
                      <TableCell>{format(new Date(op.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{op.operation_type}</TableCell>
                      <TableCell>{op.entity_type}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Progress value={progress} sx={{ height: 8, width: 80 }} />
                          <Box component="span" sx={{ fontSize: '0.75rem' }}>{op.processed_records || 0}/{op.total_records}</Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[op.status] || ""}>{op.status}</Badge></TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        {(op.status === "pending" || op.status === "processing") && (
                          <Button size="sm" variant="destructive" onClick={() => cancelBatchOperation(op.id)} aria-label="Cancel operations">Cancel</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BatchPredictionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No batch operations</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
