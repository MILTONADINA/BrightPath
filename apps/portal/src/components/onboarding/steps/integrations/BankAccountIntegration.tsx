import { useState, useEffect } from 'react';
import BusinessIcon from '@mui/icons-material/Business';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CircularProgress from '@mui/material/CircularProgress';
import InfoIcon from '@mui/icons-material/Info';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useBankAccountSettings, useSaveBankAccountSettings } from '@/hooks/useIntegrations';
import { Box } from '@mui/material';
import { ErrorState } from '@/components/shared/ErrorState';

interface BankAccountIntegrationProps {
  onComplete?: () => void;
  correlationId?: string;
}

export function BankAccountIntegration({
  onComplete,
  _correlationId,
}: BankAccountIntegrationProps) {
  const { profile } = useAuth();
  const {
    data: existingSettings,
    isLoading: settingsLoading,
    isSuccess: settingsLoaded,
    error: settingsError,
    refetch: refetchSettings,
  } = useBankAccountSettings(profile?.tenant_id);
  const saveSettings = useSaveBankAccountSettings();

  const [formData, setFormData] = useState({
    bankName: '',
    accountName: '',
    accountNumber: '',
    swiftCode: '',
    branchName: '',
    currency: '',
    paymentInstructions: '',
  });

  const [hasExisting, setHasExisting] = useState(false);
  // Id of the account already on file. "Update Bank Details" must UPDATE that
  // row — without carrying the id the save inserted a SECOND primary account and
  // left the stale one active, so the payer-facing transfer dialog kept handing
  // parents the obsolete details.
  const [existingAccountId, setExistingAccountId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (existingSettings) {
      setFormData({
        bankName: existingSettings.bank_name || '',
        accountName: existingSettings.account_name || '',
        accountNumber: existingSettings.account_number || '',
        swiftCode: existingSettings.swift_code || '',
        branchName: existingSettings.branch_name || '',
        currency: existingSettings.currency || '',
        paymentInstructions: existingSettings.payment_instructions || '',
      });
      setExistingAccountId(existingSettings.id);
      setHasExisting(true);
    }
  }, [existingSettings]);

  const handleSave = async () => {
    if (!settingsLoaded) return;
    if (
      !formData.bankName ||
      !formData.accountName ||
      !formData.accountNumber ||
      !/^[A-Z]{3}$/.test(formData.currency)
    ) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      await saveSettings.mutateAsync({
        id: existingAccountId,
        bank_name: formData.bankName,
        account_name: formData.accountName,
        account_number: formData.accountNumber,
        swift_code: formData.swiftCode || undefined,
        branch_name: formData.branchName || undefined,
        payment_instructions: formData.paymentInstructions || undefined,
        currency: formData.currency,
        is_active: true,
        is_default: true,
        tenant_id: profile?.tenant_id, // Pass tenant context explicitly if needed by API
      });
      onComplete?.();
    } catch {
      // Toast handled by mutation
    }
  };

  const isSubmitting = saveSettings.isPending;

  if (settingsLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>;
  }
  if (settingsError) {
    return (
      <ErrorState
        error={settingsError}
        title="Bank account details unavailable"
        message="The existing account could not be checked. Saving is disabled to prevent a duplicate account."
        retry={() => void refetchSettings()}
      />
    );
  }
  if (!settingsLoaded) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BusinessIcon sx={{ height: 20, width: 20 }} />
          Bank Transfer Settings
        </CardTitle>
        <CardDescription>
          Configure your bank account to receive payments via bank transfer
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Alert>
          <InfoIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            When users select bank transfer, they'll receive these details via email along with a
            unique reference number.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="bank-name">Bank Name *</Label>
          <Input
            id="bank-name"
            placeholder="e.g., Kenya Commercial Bank (KCB)"
            value={formData.bankName}
            onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="account-name">Account Name *</Label>
          <Input
            id="account-name"
            placeholder="e.g., Your School Name"
            value={formData.accountName}
            onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="account-number">Account Number *</Label>
          <Input
            id="account-number"
            placeholder="e.g., 1234567890"
            value={formData.accountNumber}
            onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="swift-code">SWIFT Code (Optional)</Label>
            <Input
              id="swift-code"
              placeholder="e.g., KCBLKENXXXX"
              value={formData.swiftCode}
              onChange={(e) => setFormData({ ...formData, swiftCode: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="branch-name">Branch Name (Optional)</Label>
            <Input
              id="branch-name"
              placeholder="e.g., Westlands Branch"
              value={formData.branchName}
              onChange={(e) => setFormData({ ...formData, branchName: e.target.value })}
            />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="account-currency">Account Currency *</Label>
          <Input
            id="account-currency"
            placeholder="e.g., KES, NGN, USD"
            value={formData.currency}
            maxLength={3}
            onChange={(e) =>
              setFormData({
                ...formData,
                currency: e.target.value.toUpperCase().replace(/[^A-Z]/g, ''),
              })
            }
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="payment-instructions">Payment Instructions (Optional)</Label>
          <Textarea
            id="payment-instructions"
            placeholder="Additional instructions for customers making bank transfers..."
            value={formData.paymentInstructions}
            onChange={(e) => setFormData({ ...formData, paymentInstructions: e.target.value })}
            rows={3}
          />
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Default: "Your payment will be verified within 1-2 business days after we receive the
            transfer."
          </Box>
        </Box>

        {hasExisting && (
          <Alert>
            <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Bank account already configured. You can update the details above.
            </AlertDescription>
          </Alert>
        )}

        <Button onClick={() => { void handleSave(); }} disabled={isSubmitting} sx={{ width: '100%' }}>
          {isSubmitting ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1 }} />
              Saving...
            </>
          ) : hasExisting ? (
            'Update Bank Details'
          ) : (
            'Save Bank Details'
          )}
        </Button>

        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          * Required fields. This information will be sent to customers who choose bank transfer
          payment.
        </Box>
      </CardContent>
    </Card>
  );
}
