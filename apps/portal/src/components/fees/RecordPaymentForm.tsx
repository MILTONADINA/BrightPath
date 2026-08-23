/**
 * Record Payment - Invoice Details & Payment Input
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { PaymentMethodSelector, PaymentMethod } from "./PaymentMethodSelector";
import {
  DuplicatePaymentDetector,
  type DuplicateVerificationState,
} from "./DuplicatePaymentDetector";
import { formatCurrency } from "@/lib/utils";
import { Invoice } from "@/types/common";
import { Box } from "@mui/material";

interface PaymentFormData {
  amount: number;
  method: PaymentMethod;
  payment_reference: string;
  phone_number?: string;
}

interface RecordPaymentFormProps {
  invoice: Invoice;
  balance: number;
  currency: string;
  formData: PaymentFormData;
  onFormDataChange: (data: PaymentFormData) => void;
  onDuplicateVerificationChange?: (state: DuplicateVerificationState) => void;
}

export function RecordPaymentForm({
  invoice,
  balance,
  currency,
  formData,
  onFormDataChange,
  onDuplicateVerificationChange,
}: RecordPaymentFormProps) {
  const isPartialPayment = formData.amount < balance;
  const remainingAfterPayment = balance - formData.amount;
  const shouldCheckDuplicate =
    formData.payment_reference.length > 0 &&
    (formData.method === "mpesa" ||
      formData.method === "mtn_momo" ||
      formData.method === "airtel_money");

  return (
    <>
      {/* Invoice Details */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: '1.125rem' }}>Invoice Details</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Invoice Number:</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>{invoice.invoice_number}</Box>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Total Amount:</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>
              {formatCurrency(invoice.total_amount, currency)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Paid Amount:</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>
              {formatCurrency(invoice.paid_amount || 0, currency)}
            </Box>
          </Box>
          <Separator />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', fontWeight: 600 }}>
            <span>Balance Due:</span>
            <Box component="span" sx={{ color: 'primary.main' }}>
              {formatCurrency(balance, currency)}
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Payment Amount */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="amount">Payment Amount *</Label>
        <Input
          id="amount"
          type="number"
          min="0.01"
          max={balance}
          step="0.01"
          value={formData.amount || ""}
          onChange={(e) =>
            onFormDataChange({ ...formData, amount: parseFloat(e.target.value) || 0 })
          }
          required
          sx={{ minHeight: '44px' }}
        />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Balance due: {formatCurrency(balance, currency)}
          </Box>
          {isPartialPayment && (
            <Badge variant="secondary">
              Partial payment - {formatCurrency(remainingAfterPayment, currency)} remaining
            </Badge>
          )}
        </Box>
        {formData.amount > 0 && formData.amount < balance && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onFormDataChange({ ...formData, amount: balance })}
            sx={{ width: '100%' }}
          >
            Pay Full Amount
          </Button>
        )}
      </Box>

      {/* Payment Method */}
      <PaymentMethodSelector
        value={formData.method}
        onValueChange={(value) => onFormDataChange({ ...formData, method: value })}
        includeManualMethods={true}
      />

      {/* Transaction Reference */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="payment_reference">Transaction Reference</Label>
        <Input
          id="payment_reference"
          placeholder="e.g., Cheque #12345, M-Pesa code, Bank transfer reference, etc."
          value={formData.payment_reference}
          onChange={(e) =>
            onFormDataChange({ ...formData, payment_reference: e.target.value })
          }
          sx={{ minHeight: '44px' }}
        />
        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Optional: Enter transaction reference, cheque number, or payment code
        </Box>
        {shouldCheckDuplicate && (
          <DuplicatePaymentDetector
            transactionId={formData.payment_reference}
            paymentMethod={formData.method}
            onVerificationStateChange={onDuplicateVerificationChange}
          />
        )}
      </Box>

      {/* Phone Number (for SMS receipt) */}
      {(formData.method === "mpesa" ||
        formData.method === "airtel_money" ||
        formData.method === "mtn_momo") && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="phone_number">Phone Number</Label>
          <Input
            id="phone_number"
            type="tel"
            placeholder="e.g., +254712345678"
            value={formData.phone_number || ""}
            onChange={(e) =>
              onFormDataChange({ ...formData, phone_number: e.target.value })
            }
            sx={{ minHeight: '44px' }}
          />
        </Box>
      )}
    </>
  );
}
