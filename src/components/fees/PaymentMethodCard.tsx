import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Badge } from "@/components/ui/badge";

interface PaymentMethodCardProps {
  method: "mpesa" | "bank" | "cash" | "card";
  title: string;
  description: string;
  available?: boolean;
}

export function PaymentMethodCard({
  method,
  title,
  description,
  available = true,
}: PaymentMethodCardProps) {
  const icons = {
    mpesa: Smartphone,
    bank: Building2,
    cash: Wallet,
    card: CreditCard,
  };

  const colors = {
    mpesa: "text-green-600",
    bank: "text-blue-600",
    cash: "text-orange-600",
    card: "text-purple-600",
  };

  const Icon = icons[method];

  return (
    <Card className={!available ? "opacity-50" : ""}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <Icon className={`h-8 w-8 ${colors[method]}`} />
          {available && <Badge variant="outline">Available</Badge>}
        </div>
        <CardTitle className="mt-2">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {!available && (
          <p className="text-sm text-muted-foreground">
            This payment method is not currently available
          </p>
        )}
      </CardContent>
    </Card>
  );
}
