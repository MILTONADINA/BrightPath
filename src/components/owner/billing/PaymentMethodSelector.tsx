import { Card, CardContent } from "@/components/ui/card";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";

interface PaymentMethodSelectorProps {
  onSelect: (method: string) => void;
  selectedMethod?: string;
}

export function PaymentMethodSelector({
  onSelect,
  selectedMethod,
}: PaymentMethodSelectorProps) {
  const paymentMethods = [
    {
      id: "mpesa",
      name: "M-Pesa",
      description: "Pay with mobile money",
      icon: SmartphoneIcon,
      color: "text-green-600",
      available: true,
    },
    {
      id: "bank_transfer",
      name: "Bank Transfer",
      description: "Direct bank transfer",
      icon: BusinessIcon,
      color: "text-blue-600",
      available: true,
    },
    {
      id: "card",
      name: "Card Payment",
      description: "Credit or debit card",
      icon: CreditCardIcon,
      color: "text-purple-600",
      available: true,
    },
    {
      id: "cash",
      name: "Cash",
      description: "Pay in person",
      icon: Wallet,
      color: "text-orange-600",
      available: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4">
      {paymentMethods.map((method) => {
        const Icon = method.icon;
        const isSelected = selectedMethod === method.id;

        return (
          <Card
            key={method.id}
            className={`cursor-pointer transition-all ${
              isSelected
                ? "ring-2 ring-primary border-primary"
                : "hover:border-primary/50"
            } ${!method.available ? "opacity-50 cursor-not-allowed" : ""}`}
            onClick={() => method.available && onSelect(method.id)}
          >
            <CardContent className="p-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div
                  className={`p-3 rounded-full bg-muted ${method.color}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="font-medium">{method.name}</h4>
                  <p className="text-sm text-muted-foreground">
                    {method.description}
                  </p>
                </div>
                {!method.available && (
                  <span className="text-xs text-muted-foreground">
                    Coming soon
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
