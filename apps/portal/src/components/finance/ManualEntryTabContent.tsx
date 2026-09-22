import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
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
  currency: string;
}

interface ManualEntryTabContentProps {
  formData: ManualFormData;
  setFormData: (data: ManualFormData) => void;
}

export function ManualEntryTabContent({
  formData,
  setFormData,
}: ManualEntryTabContentProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Alert severity="info">
        Add payment-destination details manually. BrightPath does not import bank-account
        transactions.
      </Alert>

      <Box sx={{ display: "grid", gridTemplateColumns: { sm: "repeat(2, 1fr)" }, gap: 2 }}>
        <TextField
          id="account-name"
          label="Account name"
          value={formData.name}
          onChange={(event) => setFormData({ ...formData, name: event.target.value })}
          placeholder="e.g., Main operating account"
          slotProps={{ htmlInput: { maxLength: 200 } }}
          required
          fullWidth
        />
        <TextField
          id="bank-name"
          label="Bank name"
          value={formData.bank_name}
          onChange={(event) => setFormData({ ...formData, bank_name: event.target.value })}
          placeholder="e.g., Kenya Commercial Bank"
          slotProps={{ htmlInput: { maxLength: 200 } }}
          required
          fullWidth
        />
        <TextField
          id="account-number"
          label="Account number"
          value={formData.account_number}
          onChange={(event) => setFormData({ ...formData, account_number: event.target.value })}
          placeholder="Enter account number"
          slotProps={{ htmlInput: { maxLength: 100 } }}
          required
          fullWidth
        />
        <TextField
          id="currency"
          label="Currency"
          value={formData.currency}
          onChange={(event) => setFormData({ ...formData, currency: event.target.value })}
          select
          required
          fullWidth
        >
          {BANK_ACCOUNT_CURRENCIES.map((currency) => (
            <MenuItem key={currency.code} value={currency.code}>
              {currency.code} ({currency.name})
            </MenuItem>
          ))}
        </TextField>
      </Box>
    </Box>
  );
}
