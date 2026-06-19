import { Card, CardContent } from "@/components/ui/card";
import { onActivate } from "@/lib/a11y/activate";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import PaymentsIcon from "@mui/icons-material/Payments";
import PhoneIphoneIcon from "@mui/icons-material/PhoneIphone";
import { Box } from "@mui/material";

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
      color: "success.dark",
    },
    {
      id: "airtel_money",
      name: "Airtel Money",
      description: "Pay with Airtel Money",
      icon: PhoneIphoneIcon,
      color: "error.main",
    },
    {
      id: "mtn_momo",
      name: "MTN Mobile Money",
      description: "Pay with MTN MoMo",
      icon: PaymentsIcon,
      color: "warning.dark",
    },
    {
      id: "bank_transfer",
      name: "Bank Transfer",
      description: "Direct bank transfer",
      icon: BusinessIcon,
      color: "info.dark",
    },
    {
      id: "card",
      name: "Card Payment",
      description: "Credit or debit card",
      icon: CreditCardIcon,
      color: "secondary.main",
    },
    {
      id: "cash",
      name: "Cash",
      description: "Pay in person",
      icon: AccountBalanceWalletIcon,
      color: "warning.main",
    },
  ];

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(3, 1fr)' }, gap: 2 }}>
      {paymentMethods.map((method) => {
        const Icon = method.icon;
        const isSelected = selectedMethod === method.id;

        return (
          <Card
            key={method.id}
            onClick={() => onSelect(method.id)}
            sx={{ cursor: 'pointer', outline: isSelected ? '2px solid' : 'none', outlineColor: 'primary.main', borderColor: isSelected ? 'primary.main' : undefined, '&:hover': { borderColor: 'primary.light' } }} role="button" tabIndex={0} onKeyDown={onActivate(() => { onSelect(method.id) })}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 1.5 }}>
                <Box sx={{ p: 1.5, borderRadius: '50%', bgcolor: 'action.selected', color: method.color }}>
                  <Icon sx={{ height: 24, width: 24 }} />
                </Box>
                <div>
                  <Box component="h4" sx={{ fontWeight: 500 }}>{method.name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {method.description}
                  </Box>
                </div>
              </Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
