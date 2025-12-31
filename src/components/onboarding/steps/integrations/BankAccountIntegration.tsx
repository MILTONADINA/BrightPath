import { useState, useEffect } from 'react';
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface BankAccountIntegrationProps {
  onComplete?: () => void;
  correlationId?: string;
}

export function BankAccountIntegration({ onComplete, correlationId }: BankAccountIntegrationProps) {
  const [formData, setFormData] = useState({
    bankName: '',
    accountName: '',
    accountNumber: '',
    swiftCode: '',
    branchName: '',
    paymentInstructions: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadExistingSettings();
  }, []);

  const loadExistingSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('bank_account_settings')
        .select('*')
        .eq('is_default', true)
        .eq('currency', 'KES')
        .single();

      if (data && !error) {
        setFormData({
          bankName: data.bank_name || '',
          accountName: data.account_name || '',
          accountNumber: data.account_number || '',
          swiftCode: data.swift_code || '',
          branchName: data.branch_name || '',
          paymentInstructions: data.payment_instructions || '',
        });
        setHasExisting(true);
      }
    } catch (error) {
      // No existing settings, that's fine
    }
  };

  const handleSave = async () => {
    if (!formData.bankName || !formData.accountName || !formData.accountNumber) {
      toast({
        title: 'Missing information',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase
        .from('bank_account_settings')
        .upsert(
          {
            bank_name: formData.bankName,
            account_name: formData.accountName,
            account_number: formData.accountNumber,
            swift_code: formData.swiftCode || null,
            branch_name: formData.branchName || null,
            payment_instructions: formData.paymentInstructions || null,
            currency: 'KES',
            country_code: 'KE',
            is_active: true,
            is_default: true,
          },
          {
            onConflict: 'currency,is_default',
          }
        );

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Bank account details saved successfully',
      });
      onComplete?.();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save bank account details',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BusinessIcon className="h-5 w-5" />
          Bank Transfer Settings
        </CardTitle>
        <CardDescription>
          Configure your bank account to receive payments via bank transfer
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <InfoIcon className="h-4 w-4" />
          <AlertDescription>
            When users select bank transfer, they'll receive these details via email along with a unique reference number.
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <Label htmlFor="bank-name">Bank Name *</Label>
          <Input
            id="bank-name"
            placeholder="e.g., Kenya Commercial Bank (KCB)"
            value={formData.bankName}
            onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="account-name">Account Name *</Label>
          <Input
            id="account-name"
            placeholder="e.g., Your School Name"
            value={formData.accountName}
            onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="account-number">Account Number *</Label>
          <Input
            id="account-number"
            placeholder="e.g., 1234567890"
            value={formData.accountNumber}
            onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="swift-code">SWIFT Code (Optional)</Label>
            <Input
              id="swift-code"
              placeholder="e.g., KCBLKENXXXX"
              value={formData.swiftCode}
              onChange={(e) => setFormData({ ...formData, swiftCode: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="branch-name">Branch Name (Optional)</Label>
            <Input
              id="branch-name"
              placeholder="e.g., Westlands Branch"
              value={formData.branchName}
              onChange={(e) => setFormData({ ...formData, branchName: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="payment-instructions">Payment Instructions (Optional)</Label>
          <Textarea
            id="payment-instructions"
            placeholder="Additional instructions for customers making bank transfers..."
            value={formData.paymentInstructions}
            onChange={(e) => setFormData({ ...formData, paymentInstructions: e.target.value })}
            rows={3}
          />
          <p className="text-sm text-muted-foreground">
            Default: "Your payment will be verified within 1-2 business days after we receive the transfer."
          </p>
        </div>

        {hasExisting && (
          <Alert>
            <CheckCircleIcon className="h-4 w-4" />
            <AlertDescription>Bank account already configured. You can update the details above.</AlertDescription>
          </Alert>
        )}

        <Button onClick={handleSave} disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <>
              <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            hasExisting ? 'Update Bank Details' : 'Save Bank Details'
          )}
        </Button>

        <p className="text-xs text-muted-foreground">
          * Required fields. This information will be sent to customers who choose bank transfer payment.
        </p>
      </CardContent>
    </Card>
  );
}
