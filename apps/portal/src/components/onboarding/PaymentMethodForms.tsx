import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { StripeProvider } from "@/components/payments/StripeProvider";
import { StripeCardForm } from "@/components/payments/StripeCardForm";
import { Box } from "@mui/material";

interface CardPaymentFormProps {
  stripeClientSecret: string | null;
  stripePublishableKey: string | null;
  stripeInitializing: boolean;
  stripeError: string | null;
  amount: unknown;
  /** Unit of the PaymentIntent this form confirms. */
  currency: string;
  onSuccess: () => void;
  onError: (error: string) => void;
}

export function CardPaymentForm({
  stripeClientSecret,
  stripePublishableKey,
  stripeInitializing,
  stripeError,
  amount,
  currency,
  onSuccess,
  onError,
}: CardPaymentFormProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
      {stripeClientSecret && stripePublishableKey ? (
        <StripeProvider clientSecret={stripeClientSecret} publishableKey={stripePublishableKey}>
          <StripeCardForm
            amount={amount}
            currency={currency}
            onSuccess={onSuccess}
            onError={onError}
          />
        </StripeProvider>
      ) : stripeInitializing ? (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
          <CircularProgress size={24} sx={{ mr: 1 }} />
          <Box component="span" sx={{ color: 'text.secondary' }}>Initializing payment...</Box>
        </Box>
      ) : (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            {stripeError || "Card payment is not available. Please choose another payment method or try again later."}
          </AlertDescription>
        </Alert>
      )}
    </Box>
  );
}

interface MpesaPaymentFormProps {
  phoneNumber: string;
  onPhoneChange: (value: string) => void;
}

export function MpesaPaymentForm({ phoneNumber, onPhoneChange }: MpesaPaymentFormProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        M-Pesa payment will be available once credentials are configured
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="phone">M-Pesa phone number</Label>
        <Input
          id="phone"
          type="tel"
          placeholder="254712345678"
          value={phoneNumber}
          onChange={(e) => onPhoneChange(e.target.value)}
        />
      </Box>
    </Box>
  );
}

interface BankTransferFormProps {
  bankDetails: { accountName: string; accountNumber: string; bank: string };
  onBankDetailsChange: (details: { accountName: string; accountNumber: string; bank: string }) => void;
}

export function BankTransferForm({ bankDetails, onBankDetailsChange }: BankTransferFormProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
        Complete bank transfer details below. Payment will be verified manually.
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="bank-name">Bank Name</Label>
        <Input
          id="bank-name"
          placeholder="e.g., KCB Bank Kenya"
          value={bankDetails.bank}
          onChange={(e) => onBankDetailsChange({ ...bankDetails, bank: e.target.value })}
        />
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="account-name">Account Name</Label>
        <Input
          id="account-name"
          placeholder="Your school name or organization"
          value={bankDetails.accountName}
          onChange={(e) => onBankDetailsChange({ ...bankDetails, accountName: e.target.value })}
        />
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="account-number">Account Number</Label>
        <Input
          id="account-number"
          placeholder="Your bank account number"
          value={bankDetails.accountNumber}
          onChange={(e) => onBankDetailsChange({ ...bankDetails, accountNumber: e.target.value })}
        />
      </Box>

      <Box sx={{ p: 1.5, bgcolor: 'info.light', borderRadius: 1, border: 1, borderColor: 'info.light' }}>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'info.dark' }}>
          <strong>Note:</strong> After submitting, you'll receive bank details to complete the transfer. Your account will be activated once payment is verified.
        </Box>
      </Box>
    </Box>
  );
}
