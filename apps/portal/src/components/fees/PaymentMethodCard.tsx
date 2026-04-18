import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import BusinessIcon from "@mui/icons-material/Business";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";

interface PaymentMethodCardProps {
  method: "mpesa" | "bank" | "cash" | "card";
  title: string;
  description: string;
  available?: boolean;
}

export const PaymentMethodCard = React.memo(function PaymentMethodCard({
  method,
  title,
  description,
  available = true,
}: PaymentMethodCardProps) {
  const icons = {
    mpesa: SmartphoneIcon,
    bank: BusinessIcon,
    cash: AccountBalanceWalletIcon,
    card: CreditCardIcon,
  };

  const colors = {
    mpesa: 'success.dark',
    bank: 'primary.dark',
    cash: 'warning.dark',
    card: 'secondary.dark',
  };

  const Icon = icons[method];

  return (
    <Card sx={{ opacity: available ? 1 : 0.5 }}>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Icon sx={{ height: 32, width: 32, color: colors[method] }} />
          {available && <Badge variant="outline">Available</Badge>}
        </Box>
        <CardTitle sx={{ mt: 1 }}>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {!available && (
          <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            This payment method is not currently available
          </Typography>
        )}
      </CardContent>
    </Card>
  );
});
