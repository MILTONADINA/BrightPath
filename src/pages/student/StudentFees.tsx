import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, CreditCard } from "lucide-react";

const StudentFees = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">My Fees</h1>
          <p className="text-muted-foreground">
            View statements and pay fees
          </p>
        </div>
        <Button>
          <CreditCard className="mr-2 h-4 w-4" />
          Pay Fees
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Fee Statement
          </CardTitle>
          <CardDescription>Current balance and payment history</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">KES 25,000</p>
          <p className="text-sm text-muted-foreground">Outstanding balance</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentFees;
