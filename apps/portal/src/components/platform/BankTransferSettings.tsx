import CircularProgress from "@mui/material/CircularProgress";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Box } from "@mui/material";

export interface PlatformPaymentSettingsDraft {
  bank_name?: string;
  bank_account_name?: string;
  bank_account_number?: string;
  bank_swift_code?: string;
  bank_branch_name?: string;
  bank_enabled?: boolean;
}

interface BankTransferSettingsProps {
  formData: PlatformPaymentSettingsDraft;
  setFormData: React.Dispatch<React.SetStateAction<PlatformPaymentSettingsDraft>>;
  onSave: () => void;
  isSaving: boolean;
}

export function BankTransferSettings({ formData, setFormData, onSave, isSaving }: BankTransferSettingsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bank Account Details</CardTitle>
        <CardDescription>
          Your bank account where subscription payments will be deposited
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="bank-name">Bank Name</Label>
          <Input
            id="bank-name"
            placeholder="e.g., Kenya Commercial Bank (KCB)"
            value={formData.bank_name || ''}
            onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="bank-account-name">Account Name</Label>
          <Input
            id="bank-account-name"
            placeholder="e.g., BrightPath Platform Ltd"
            value={formData.bank_account_name || ''}
            onChange={(e) => setFormData({ ...formData, bank_account_name: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="bank-account-number">Account Number</Label>
          <Input
            id="bank-account-number"
            placeholder="e.g., 1234567890"
            value={formData.bank_account_number || ''}
            onChange={(e) => setFormData({ ...formData, bank_account_number: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="bank-swift">SWIFT Code</Label>
            <Input
              id="bank-swift"
              placeholder="e.g., KCBLKENXXXX"
              value={formData.bank_swift_code || ''}
              onChange={(e) => setFormData({ ...formData, bank_swift_code: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="bank-branch">Branch Name</Label>
            <Input
              id="bank-branch"
              placeholder="e.g., Westlands Branch"
              value={formData.bank_branch_name || ''}
              onChange={(e) => setFormData({ ...formData, bank_branch_name: e.target.value })}
            />
          </Box>
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label htmlFor="bank-enabled">Enable Bank Transfer</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Allow bank transfers for subscriptions</Box>
          </Box>
          <Switch
            id="bank-enabled"
            checked={formData.bank_enabled || false}
            onCheckedChange={(checked) => setFormData({ ...formData, bank_enabled: checked })}
          />
        </Box>

        <Button onClick={onSave} disabled={isSaving} sx={{ width: '100%' }}>
          {isSaving ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1 }} />
              Saving...
            </>
          ) : (
            <>
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Save Bank Details
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
