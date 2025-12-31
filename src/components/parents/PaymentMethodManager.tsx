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
  const [methods, setMethods] = useState<PaymentMethod[]>([
    {
      id: "1",
      type: "mpesa",
      label: "M-Pesa",
      details: "+254 712 345 678",
      is_default: true,
    },
  ]);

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
        return <SmartphoneIcon className="h-5 w-5" />;
      case "card":
        return <CreditCardIcon className="h-5 w-5" />;
      case "bank":
        return <ApartmentIcon className="h-5 w-5" />;
      default:
        return <CreditCardIcon className="h-5 w-5" />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Payment Methods</CardTitle>
            <CardDescription>Manage how you pay for your subscription</CardDescription>
          </div>
          <Button size="sm">
            <AddIcon className="mr-2 h-4 w-4" />
            Add Method
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {methods.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No payment methods added yet
          </div>
        ) : (
          methods.map((method) => (
            <div
              key={method.id}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  {getIcon(method.type)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{method.label}</span>
                    {method.is_default && (
                      <Badge variant="default" className="text-xs">Default</Badge>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">{method.details}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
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
                >
                  <DeleteIcon className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
