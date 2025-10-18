import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, ArrowRightLeft, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const TransferRequests = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Principal Transfer Requests</h1>
          <p className="text-muted-foreground">
            Create and track principal transfers between schools
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Request
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5" />
            Active Transfer Requests
          </CardTitle>
          <CardDescription>Requests awaiting platform approval</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <h3 className="font-semibold">Principal Transfer: Dr. Wanjiku</h3>
              <p className="text-sm text-muted-foreground">Nairobi Campus → Mombasa Branch</p>
            </div>
            <Badge variant="outline" className="gap-1">
              <Clock className="h-3 w-3" />
              Pending
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TransferRequests;
