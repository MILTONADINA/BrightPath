import { Card, CardContent } from "@/components/ui/card";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import PaymentsIcon from "@mui/icons-material/Payments";
import PhoneIphoneIcon from "@mui/icons-material/PhoneIphone";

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
      description: "Pay with M-Pesa mobile money",
      icon: SmartphoneIcon,
      color: "text-green-600",
    },
    {
      id: "airtel_money",
      name: "Airtel Money",
      description: "Pay with Airtel Money",
      icon: PhoneIphoneIcon,
      color: "text-red-600",
    },
    {
      id: "mtn_momo",
      name: "MTN Mobile Money",
      description: "Pay with MTN MoMo",
      icon: PaymentsIcon,
      color: "text-yellow-600",
    },
    {
      id: "bank_transfer",
      name: "Bank Transfer",
      description: "Direct bank transfer",
      icon: BusinessIcon,
      color: "text-blue-600",
    },
    {
      id: "card",
      name: "Card Payment",
      description: "Credit or debit card",
      icon: CreditCardIcon,
      color: "text-purple-600",
    },
    {
      id: "cash",
      name: "Cash",
      description: "Pay in person",
      icon: AccountBalanceWalletIcon,
      color: "text-orange-600",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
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
            }`}
            onClick={() => onSelect(method.id)}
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
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
