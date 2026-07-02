import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DeleteIcon from "@mui/icons-material/Delete";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { toast } from "sonner";

type PaymentMethod = {
  id: string;
  type: "mpesa" | "card" | "bank";
  label: string;
  details: string;
  is_default: boolean;
};

export function PaymentMethodManager() {
  // No backend stores managed payment methods yet (only an analytics
  // revenue-by-method read exists), so start empty rather than fabricate a fake
  // M-Pesa entry. The list renders the honest "No payment methods added yet"
  // empty state until a real payment-methods CRUD endpoint backs this panel.
  const [methods, setMethods] = useState<PaymentMethod[]>([]);

  const handleSetDefault = (id: string) => {
    setMethods(methods.map(m => ({ ...m, is_default: m.id === id })));
    toast.success("Default payment method updated");
  };

  const handleRemove = (id: string) => {
    if (methods.find(m => m.id === id)?.is_default) {
      toast.error("Cannot remove default payment method");
      return;
    }
    setMethods(methods.filter(m => m.id !== id));
    toast.success("Payment method removed");
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "mpesa":
        return <SmartphoneIcon sx={{ height: 20, width: 20 }} />;
      case "card":
        return <CreditCardIcon sx={{ height: 20, width: 20 }} />;
      case "bank":
        return <ApartmentIcon sx={{ height: 20, width: 20 }} />;
      default:
        return <CreditCardIcon sx={{ height: 20, width: 20 }} />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Payment Methods</CardTitle>
            <CardDescription>Manage how you pay for your subscription</CardDescription>
          </Box>
          {/* No add-payment-method endpoint exists yet; disable rather than
              present a control that silently no-ops. */}
          <Button size="sm" disabled title="Adding payment methods is coming soon">
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Add Method
          </Button>
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {methods.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            No payment methods added yet
          </Box>
        ) : (
          methods.map((method) => (
            <Box
              key={method.id}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'all 0.2s' }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'primary.light', color: 'primary.main' }}>
                  {getIcon(method.type)}
                </Box>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box component="span" sx={{ fontWeight: 500 }}>{method.label}</Box>
                    {method.is_default && (
                      <Badge variant="default" sx={{ fontSize: '0.75rem' }}>Default</Badge>
                    )}
                  </Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{method.details}</Box>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {!method.is_default && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSetDefault(method.id)}
                  >
                    Set Default
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleRemove(method.id)}
                  disabled={method.is_default}
                  aria-label={`Remove ${method.label}`}
                >
                  <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                </Button>
              </Box>
            </Box>
          ))
        )}
      </CardContent>
    </Card>
  );
}
