# Tenant Localization Guide

**Purpose:** How to configure currency, phone formats, and locales per school or region

---

## Overview

SchoolHub Africa supports multi-tenancy with per-tenant localization. This allows schools in different countries to use their local currency, phone formats, grading systems, and date/time preferences.

## Architecture

Localization is controlled through two mechanisms:

1. **Tenant Configuration** (`tenant_config` table): Stores per-tenant settings
2. **React Hook** (`useTenantConfig`): Provides type-safe access to configuration

---

## Configuration Schema

### Currency Settings

```typescript
currency: {
  code: string;        // ISO 4217 code (e.g., "KES", "UGX", "TZS", "NGN")
  symbol: string;      // Display symbol (e.g., "KSh", "USh", "TSh", "₦")
  name: string;        // Full name (e.g., "Kenyan Shilling")
  decimals: number;    // Decimal places (usually 2)
  position: "before" | "after";  // Symbol position
}
```

### Phone Number Settings

```typescript
phone: {
  country_code: string;      // ISO 3166-1 alpha-2 (e.g., "KE", "UG", "TZ")
  dial_code: string;         // International dial code (e.g., "+254", "+256")
  format: string;            // Display format template
  validation_regex: string;  // Validation pattern
  example: string;           // Example number for help text
}
```

### Date & Time Settings

```typescript
locale: {
  code: string;            // BCP 47 code (e.g., "en-KE", "en-UG", "sw-TZ")
  language: string;        // ISO 639-1 (e.g., "en", "sw")
  date_format: string;     // Display format (e.g., "DD/MM/YYYY", "MM/DD/YYYY")
  time_format: "12h" | "24h";  // Time display format
  first_day_of_week: 0 | 1;   // 0=Sunday, 1=Monday
  timezone: string;        // IANA timezone (e.g., "Africa/Nairobi")
}
```

### Grading System Settings

```typescript
grading: {
  system: "percentage" | "gpa" | "letter" | "custom";
  scale_min: number;       // Minimum score
  scale_max: number;       // Maximum score
  passing_grade: number;   // Minimum passing score
  grade_labels: Array<{   // Grade boundaries
    min: number;
    max: number;
    label: string;
    description: string;
  }>;
}
```

---

## Pre-configured Regional Presets

### Kenya

```json
{
  "currency": {
    "code": "KES",
    "symbol": "KSh",
    "name": "Kenyan Shilling",
    "decimals": 2,
    "position": "before"
  },
  "phone": {
    "country_code": "KE",
    "dial_code": "+254",
    "format": "+254 XXX XXX XXX",
    "validation_regex": "^\\+254[17]\\d{8}$",
    "example": "+254712345678"
  },
  "locale": {
    "code": "en-KE",
    "language": "en",
    "date_format": "DD/MM/YYYY",
    "time_format": "24h",
    "first_day_of_week": 1,
    "timezone": "Africa/Nairobi"
  },
  "grading": {
    "system": "percentage",
    "scale_min": 0,
    "scale_max": 100,
    "passing_grade": 50,
    "grade_labels": [
      { "min": 80, "max": 100, "label": "A", "description": "Excellent" },
      { "min": 70, "max": 79, "label": "B", "description": "Very Good" },
      { "min": 60, "max": 69, "label": "C", "description": "Good" },
      { "min": 50, "max": 59, "label": "D", "description": "Satisfactory" },
      { "min": 0, "max": 49, "label": "E", "description": "Fail" }
    ]
  }
}
```

### Uganda

```json
{
  "currency": {
    "code": "UGX",
    "symbol": "USh",
    "name": "Ugandan Shilling",
    "decimals": 0,
    "position": "before"
  },
  "phone": {
    "country_code": "UG",
    "dial_code": "+256",
    "format": "+256 XXX XXX XXX",
    "validation_regex": "^\\+256[37]\\d{8}$",
    "example": "+256712345678"
  },
  "locale": {
    "code": "en-UG",
    "language": "en",
    "date_format": "DD/MM/YYYY",
    "time_format": "24h",
    "first_day_of_week": 1,
    "timezone": "Africa/Kampala"
  }
}
```

### Tanzania

```json
{
  "currency": {
    "code": "TZS",
    "symbol": "TSh",
    "name": "Tanzanian Shilling",
    "decimals": 0,
    "position": "before"
  },
  "phone": {
    "country_code": "TZ",
    "dial_code": "+255",
    "format": "+255 XXX XXX XXX",
    "validation_regex": "^\\+255[67]\\d{8}$",
    "example": "+255712345678"
  },
  "locale": {
    "code": "sw-TZ",
    "language": "sw",
    "date_format": "DD/MM/YYYY",
    "time_format": "24h",
    "first_day_of_week": 1,
    "timezone": "Africa/Dar_es_Salaam"
  }
}
```

### Nigeria

```json
{
  "currency": {
    "code": "NGN",
    "symbol": "₦",
    "name": "Nigerian Naira",
    "decimals": 2,
    "position": "before"
  },
  "phone": {
    "country_code": "NG",
    "dial_code": "+234",
    "format": "+234 XXX XXX XXXX",
    "validation_regex": "^\\+234[789]\\d{9}$",
    "example": "+2348012345678"
  },
  "locale": {
    "code": "en-NG",
    "language": "en",
    "date_format": "DD/MM/YYYY",
    "time_format": "12h",
    "first_day_of_week": 1,
    "timezone": "Africa/Lagos"
  }
}
```

---

## Usage in Code

### Accessing Configuration

```typescript
import { useTenantConfig } from '@/hooks/useTenantConfig';

function MyComponent() {
  const { currency, phone, locale, grading, formatCurrency, formatPhone } = useTenantConfig();

  // Format currency
  const amount = 15000;
  const displayAmount = formatCurrency(amount);
  // Kenya: "KSh 15,000"
  // Uganda: "USh 15,000"
  // Nigeria: "₦15,000.00"

  // Format phone number
  const rawPhone = "712345678";
  const displayPhone = formatPhone(rawPhone);
  // Kenya: "+254 712 345 678"
  // Uganda: "+256 712 345 678"

  // Access raw config
  const currencyCode = currency.code;  // "KES", "UGX", etc.
  const passingGrade = grading.passing_grade;  // 50, 40, etc.

  return (
    <div>
      <p>Amount: {displayAmount}</p>
      <p>Phone: {displayPhone}</p>
      <p>Currency: {currencyCode}</p>
    </div>
  );
}
```

### Validation Schemas

```typescript
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { z } from 'zod';

function MyForm() {
  const { phone } = useTenantConfig();

  const schema = z.object({
    phoneNumber: z.string()
      .regex(
        new RegExp(phone.validation_regex),
        `Please enter a valid ${phone.country_code} phone number (e.g., ${phone.example})`
      ),
  });

  // Use schema for form validation
}
```

### Dynamic Content

```typescript
import { useTenantConfig } from '@/hooks/useTenantConfig';

function PaymentForm() {
  const { currency, formatCurrency } = useTenantConfig();

  return (
    <div>
      <Label htmlFor="amount">
        Amount ({currency.symbol})
      </Label>
      <Input
        id="amount"
        type="number"
        step={currency.decimals > 0 ? "0.01" : "1"}
        min="0"
        placeholder={`e.g., ${formatCurrency(1000)}`}
      />
    </div>
  );
}
```

---

## Administrative Configuration

### Via Dashboard (Platform Admin)

1. Navigate to **Settings → Localization**
2. Select region from presets OR configure custom settings
3. Preview changes in real-time
4. Save configuration (applies immediately)

### Via Database (Manual)

```sql
-- Update tenant configuration
UPDATE tenant_config
SET config = jsonb_set(
  config,
  '{currency}',
  '{"code": "UGX", "symbol": "USh", "name": "Ugandan Shilling", "decimals": 0, "position": "before"}'
)
WHERE tenant_id = 'your-tenant-id';

-- Update phone config
UPDATE tenant_config
SET config = jsonb_set(
  config,
  '{phone}',
  '{"country_code": "UG", "dial_code": "+256", "format": "+256 XXX XXX XXX", "validation_regex": "^\\+256[37]\\d{8}$", "example": "+256712345678"}'
)
WHERE tenant_id = 'your-tenant-id';
```

---

## Testing Multi-Locale Support

### Test Checklist

For each region/tenant:

- [ ] Currency symbol displays correctly in all UI elements
- [ ] Currency amounts format with correct decimals
- [ ] Phone number validation accepts valid local numbers
- [ ] Phone number validation rejects invalid formats
- [ ] Phone numbers display in correct format
- [ ] Date displays in correct format (DD/MM vs MM/DD)
- [ ] Time displays in correct format (12h vs 24h)
- [ ] First day of week is correct in calendars
- [ ] Grading scale displays correctly
- [ ] Passing grade calculated correctly
- [ ] Grade labels match local conventions
- [ ] Invoices show correct currency
- [ ] Receipts show correct currency and format
- [ ] Reports use correct date/time/currency formats
- [ ] SMS/Email use correct phone/date formats

### Example Test Data

```typescript
const testTenants = [
  { country: "Kenya", currency: "KES", phone: "+254712345678", amount: 15000.50 },
  { country: "Uganda", currency: "UGX", phone: "+256712345678", amount: 50000 },
  { country: "Tanzania", currency: "TZS", phone: "+255712345678", amount: 35000 },
  { country: "Nigeria", currency: "NGN", phone: "+2348012345678", amount: 25000.00 },
];

for (const tenant of testTenants) {
  // Verify formatting, validation, display
}
```

---

## Migration from Hard-coded Values

### Identify Hard-coded Values

```bash
# Search for hard-coded currency
grep -r "KES" src/
grep -r "KSh" src/

# Search for hard-coded phone formats
grep -r "+254" src/
grep -r "Kenya" src/

# Search for hard-coded date formats
grep -r "DD/MM/YYYY" src/
```

### Replace with Hook Usage

```typescript
// ❌ BEFORE (hard-coded)
const amount = `KSh ${value.toLocaleString()}`;
const phone = input.startsWith('+254') ? input : '+254' + input;

// ✅ AFTER (config-driven)
const { formatCurrency, formatPhone } = useTenantConfig();
const amount = formatCurrency(value);
const phone = formatPhone(input);
```

---

## Adding a New Region

1. **Define Configuration:** Create JSON preset for new region
2. **Add to Presets:** Update `regionPresets.ts` with new configuration
3. **Test Validation:** Verify phone/currency validation patterns work
4. **Update Documentation:** Add region to this guide
5. **Test End-to-End:** Run full suite against new region config

---

## Troubleshooting

### Currency not displaying correctly
- Check `tenant_config.config.currency` is set
- Verify `formatCurrency()` is used consistently
- Check browser locale doesn't override

### Phone validation failing
- Verify regex pattern in `tenant_config.config.phone.validation_regex`
- Test with example number from config
- Check for leading/trailing whitespace in input

### Date format wrong
- Check `tenant_config.config.locale.date_format`
- Verify date-fns is using correct format string
- Test with various date values

### Missing configuration
- Verify tenant has entry in `tenant_config` table
- Check `useTenantConfig` hook loads successfully
- Confirm no JavaScript errors in console

---

## Best Practices

1. **Always use hooks:** Never hard-code currency/phone/date values
2. **Test with multiple regions:** Verify code works for all supported countries
3. **Document assumptions:** Note if certain features are region-specific
4. **Provide examples:** Show users what format is expected
5. **Graceful fallbacks:** Have default behavior if config missing
6. **Validate consistently:** Use same validation on client and server
7. **Respect user locale:** Use browser/system locale when appropriate

---

**Document Version:** 1.0  
**Last Updated:** 2025-10-23  
**Next Review:** When adding new regions
