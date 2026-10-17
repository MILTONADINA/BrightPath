/**
 * Country and tier constants shared by tenant setup forms.
 *
 * Kept in a separate file from components so that React fast-refresh
 * does not complain about non-component exports in component files.
 */

export const COUNTRIES = [
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "RW", name: "Rwanda", currency: "RWF" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "ET", name: "Ethiopia", currency: "ETB" },
] as const;

export const TIERS = [
  { value: "free", label: "Free" },
  { value: "silver", label: "Silver" },
  { value: "gold", label: "Gold" },
  { value: "platinum", label: "Platinum" },
  { value: "diamond", label: "Diamond" },
  { value: "custom", label: "Custom" },
] as const;
