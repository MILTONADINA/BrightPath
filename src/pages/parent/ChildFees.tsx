import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, FileText, Receipt } from "lucide-react";

const ChildFees = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Fees & Payments</h1>
          <p className="text-muted-foreground">
            View statements, pay fees, and access receipts
          </p>
        </div>
        <Button onClick={() => navigate("/parent/child-fees")}>
          <CreditCard className="mr-2 h-4 w-4" />
          Pay Now
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Statements
            </CardTitle>
            <CardDescription>Outstanding balance and history</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">KES 25,000</p>
            <p className="text-sm text-muted-foreground">Outstanding balance</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Payment History
            </CardTitle>
            <CardDescription>Previous payments and receipts</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate("/parent/child-fees")}
            >
              View Receipts
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ChildFees;
