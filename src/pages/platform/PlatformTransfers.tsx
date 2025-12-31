import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const PlatformTransfers = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Principal Transfer Requests</h1>
        <p className="text-muted-foreground">
          Approve or deny principal transfers with audit trail
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pending Approvals</CardTitle>
          <CardDescription>Transfer requests awaiting platform review</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="font-semibold">Dr. Wanjiku Kamau</h3>
                <Badge variant="outline" className="gap-1">
                  <AccessTimeIcon className="h-3 w-3" />
                  Pending
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Kenya Education Network: Nairobi Campus → Mombasa Branch
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Requested by: Jane Njeri (Owner) • 2 days ago
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline">
                <CancelIcon className="mr-2 h-4 w-4" />
                Deny
              </Button>
              <Button size="sm">
                <CheckCircleIcon className="mr-2 h-4 w-4" />
                Approve
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PlatformTransfers;
