import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CloseIcon from "@mui/icons-material/Close";
import StorageIcon from "@mui/icons-material/Storage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-6xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold flex items-center gap-4 sm:gap-2">
          <StorageIcon className="h-12 w-12 sm:h-8 sm:w-8" />
          Batch Operations
        </h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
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
            <div className="text-xl sm:text-base">Loading batch operations...</div>
          ) : operations && operations.length > 0 ? (
            <div className="space-y-6 sm:space-y-4">
              {operations.map((op) => {
                const progress = (op.processed_records / op.total_records) * 100;
                
                return (
                  <div key={op.id} className="p-6 sm:p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-4 sm:mb-3 gap-4 sm:gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 sm:gap-2 mb-2 sm:mb-1">
                          <p className="text-lg sm:text-base font-medium capitalize">
                            {op.operation_type} {op.entity_type}
                          </p>
                          {getStatusBadge(op.status)}
                        </div>
                        <p className="text-base sm:text-sm text-muted-foreground">
                          {op.processed_records} of {op.total_records} records processed
                          {op.failed_records > 0 && ` • ${op.failed_records} failed`}
                        </p>
                        <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
                          Started {formatDistanceToNow(new Date(op.created_at), { addSuffix: true })}
                        </p>
                      </div>
                      {(op.status === "pending" || op.status === "processing") && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => cancelBatchOperation(op.id)}
                          className="touch-manipulation min-h-[48px] sm:min-h-[36px]"
                        >
                          <CloseIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-2 sm:mr-1" />
                          Cancel
                        </Button>
                      )}
                    </div>
                    
                    {op.status === "processing" && (
                      <Progress value={progress} className="h-3 sm:h-2" />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 sm:py-8 text-muted-foreground">
              <StorageIcon className="h-16 w-16 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-2 opacity-50" />
              <p className="text-lg sm:text-base">No batch operations</p>
              <p className="text-base sm:text-sm">Batch operations will appear here</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
