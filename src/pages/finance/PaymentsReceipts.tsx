import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Receipt, Smartphone } from "lucide-react";

const PaymentsReceipts = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Payments & Receipts</h1>
          <p className="text-muted-foreground">
            Record payments and generate receipts
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Record Payment
        </Button>
      </div>

      <section aria-labelledby="payment-options-heading">
        <h2 id="payment-options-heading" className="sr-only">Payment Options</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                Manual Payment
              </CardTitle>
            <CardDescription>Record cash or bank payment</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Record Payment</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" />
              M-Pesa Reconciliation
            </CardTitle>
            <CardDescription>Match mobile money transactions</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full">Reconcile M-Pesa</Button>
          </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
};

export default PaymentsReceipts;
