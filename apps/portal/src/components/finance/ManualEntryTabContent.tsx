import ErrorIcon from "@mui/icons-material/Error";
import { TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import { AFRICAN_CURRENCIES } from "@/lib/constants/countries";
import { CURRENCIES } from "@/lib/constants/finance";

const BANK_ACCOUNT_CURRENCIES = [
  ...AFRICAN_CURRENCIES,
  ...CURRENCIES.filter(
    ({ code }) => !AFRICAN_CURRENCIES.some((currency) => currency.code === code),
  ),
].sort((left, right) => left.code.localeCompare(right.code));

export interface ManualFormData {
  name: string;
  bank_name: string;
  account_number: string;
  account_type: "checking" | "savings" | "current" | "other";
  currency: string;
  balance: string;
}

interface ManualEntryTabContentProps {
  formData: ManualFormData;
  setFormData: (data: ManualFormData) => void;
}

export function ManualEntryTabContent({ formData, setFormData }: ManualEntryTabContentProps) {
  return (
    <TabsContent value="manual" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert>
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          Manually add bank account details. Transactions will need to be imported or synced separately.
        </AlertDescription>
      </Alert>

      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="account-name">Account Name *</Label>
          <Input
            id="account-name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Main Operating Account"
            required
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="bank-name">Bank Name *</Label>
          <Input
            id="bank-name"
            value={formData.bank_name}
            onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
            placeholder="e.g., Kenya Commercial Bank"
            required
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="account-number">Account Number *</Label>
          <Input
            id="account-number"
            value={formData.account_number}
            onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
            placeholder="Enter account number"
            required
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="account-type">Account Type *</Label>
          <Select
            value={formData.account_type}
            onValueChange={(v) => setFormData({ ...formData, account_type: v as typeof formData.account_type })}
          >
            <SelectTrigger id="account-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="checking">Checking</SelectItem>
              <SelectItem value="savings">Savings</SelectItem>
              <SelectItem value="current">Current</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="currency">Currency *</Label>
          <Select
            value={formData.currency}
            onValueChange={(v) => setFormData({ ...formData, currency: v })}
          >
            <SelectTrigger id="currency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BANK_ACCOUNT_CURRENCIES.map((currency) => (
                <SelectItem key={currency.code} value={currency.code}>
                  {currency.code} ({currency.name})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="balance">Opening Balance</Label>
          <Input
            id="balance"
            type="number"
            step="0.01"
            value={formData.balance}
            onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
            placeholder="0.00"
          />
        </Box>
      </Box>
    </TabsContent>
  );
}
