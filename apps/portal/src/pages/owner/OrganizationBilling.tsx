import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

const OrganizationBilling = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Billing & Plans</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage organization subscriptions and payments
          </Box>
        </div>
        <Button disabled title="Coming soon" aria-label="Download invoice (coming soon)">
          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Download Invoice
        </Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CreditCardIcon sx={{ height: 20, width: 20 }} />
              Active Plans
            </CardTitle>
            <CardDescription>Current subscriptions across schools</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              View and manage subscription plans for your network
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 20, width: 20 }} />
              Invoices
            </CardTitle>
            <CardDescription>Payment history and upcoming renewals</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Access invoices and payment methods
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default OrganizationBilling;
