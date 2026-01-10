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

interface BatchOperation { id: string; operation_type: string; entity_type: string; total_records: number; processed_records?: number; failed_records?: number; status: string; created_at: string; started_at?: string; completed_at?: string }

export default function BatchOperationsDashboard() {
  const { t } = useTranslation('pages');
  const { operations, isLoading, cancelBatchOperation, error } = useBatchOperations();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Batch Operations" description="View and manage batch operations" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Operations</CardTitle>
            <BatchPredictionIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedOps.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Running</CardTitle>
            <PlayArrowIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{running.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{completed.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <ErrorIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{failed.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Operations</CardTitle><CardDescription>{typedOps.length} operations</CardDescription></CardHeader>
        <CardContent>
          {typedOps.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Created</TableHead><TableHead>Type</TableHead><TableHead>Entity</TableHead><TableHead className="text-center">Progress</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedOps.slice(0, 20).map((op) => {
                  const progress = op.total_records ? ((op.processed_records || 0) / op.total_records) * 100 : 0;
                  return (
                    <TableRow key={op.id}>
                      <TableCell>{format(new Date(op.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell className="font-medium">{op.operation_type}</TableCell>
                      <TableCell>{op.entity_type}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center gap-2">
                          <Progress value={progress} className="h-2 w-20" />
                          <span className="text-xs">{op.processed_records || 0}/{op.total_records}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center"><Badge className={statusColors[op.status] || ""}>{op.status}</Badge></TableCell>
                      <TableCell className="text-center">
                        {(op.status === "pending" || op.status === "processing") && (
                          <Button size="sm" variant="destructive" onClick={() => cancelBatchOperation(op.id)} aria-label="Cancel operations">Cancel</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><BatchPredictionIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No batch operations</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
