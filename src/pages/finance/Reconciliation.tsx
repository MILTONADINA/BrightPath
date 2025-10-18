import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, AlertTriangle } from "lucide-react";

const Reconciliation = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Reconciliation</h1>
          <p className="text-muted-foreground">
            Match transactions to invoices and handle exceptions
          </p>
        </div>
        <Button>
          <CheckCircle className="mr-2 h-4 w-4" />
          Auto-Match
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Unmatched Transactions
          </CardTitle>
          <CardDescription>Exceptions requiring review</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Review and match unreconciled transactions with full audit trail
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Reconciliation;
