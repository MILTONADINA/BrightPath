import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Button } from "@/components/ui/button";

const OrganizationBilling = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Billing & Plans</h1>
          <p className="text-muted-foreground">
            Manage organization subscriptions and payments
          </p>
        </div>
        <Button>
          <DownloadIcon className="mr-2 h-4 w-4" />
          Download Invoice
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCardIcon className="h-5 w-5" />
              Active Plans
            </CardTitle>
            <CardDescription>Current subscriptions across schools</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              View and manage subscription plans for your network
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DescriptionIcon className="h-5 w-5" />
              Invoices
            </CardTitle>
            <CardDescription>Payment history and upcoming renewals</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Access invoices and payment methods
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OrganizationBilling;
