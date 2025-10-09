import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Database, X } from "lucide-react";
import { useBatchOperations } from "@/hooks/useBatchOperations";
import { formatDistanceToNow } from "date-fns";

export default function BatchOperations() {
  const { operations, isLoading, cancelBatchOperation } = useBatchOperations();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="secondary">Completed</Badge>;
      case "processing":
        return <Badge className="bg-blue-500">Processing</Badge>;
      case "failed":
        return <Badge variant="destructive">Failed</Badge>;
      case "cancelled":
        return <Badge variant="outline">Cancelled</Badge>;
      default:
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Database className="h-8 w-8" />
          Batch Operations
        </h1>
        <p className="text-muted-foreground mt-2">
          Monitor and manage bulk data operations
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active & Recent Operations</CardTitle>
          <CardDescription>
            Track the progress of batch operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading batch operations...</div>
          ) : operations && operations.length > 0 ? (
            <div className="space-y-4">
              {operations.map((op) => {
                const progress = (op.processed_records / op.total_records) * 100;
                
                return (
                  <div key={op.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium capitalize">
                            {op.operation_type} {op.entity_type}
                          </p>
                          {getStatusBadge(op.status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {op.processed_records} of {op.total_records} records processed
                          {op.failed_records > 0 && ` • ${op.failed_records} failed`}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Started {formatDistanceToNow(new Date(op.created_at), { addSuffix: true })}
                        </p>
                      </div>
                      {(op.status === "pending" || op.status === "processing") && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => cancelBatchOperation(op.id)}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Cancel
                        </Button>
                      )}
                    </div>
                    
                    {op.status === "processing" && (
                      <Progress value={progress} className="h-2" />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Database className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No batch operations</p>
              <p className="text-sm">Batch operations will appear here</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
