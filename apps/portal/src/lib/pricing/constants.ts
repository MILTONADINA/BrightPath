/**
 * Centralized Pricing Constants
 * Used across landing page and signup flow for consistency
 */

// Standalone plan pricing (individual schools)
// Tier names match the landing page (Free, Basic, Pro, Enterprise)
export const STANDALONE_BASE_PRICES = {
  basic: "30000.00",     // was bronze
  pro: "50000.00",       // was silver
  enterprise: "90000.00", // was gold
} as const;

// Group plan pricing (networks, multi-school)
// Tier names match the landing page (Free, Basic, Pro, Enterprise)
export const GROUP_BASE_PRICES = {
  basic: "90000.00",      // was bronze
  pro: "150000.00",       // was silver
  enterprise: "250000.00", // was gold
} as const;

// Feature pricing for standalone plans
export const STANDALONE_FEATURE_PRICING = {
  advanced_analytics: { name: "Advanced Analytics", price: "5000.00", included: false },
  mobile_money: { name: "Mobile Money Integration", price: "3000.00", included: false },
  sms_notifications: { name: "SMS Notifications", price: "2000.00", included: false },
  whatsapp_integration: { name: "WhatsApp Integration", price: "2500.00", included: false },
  custom_reports: { name: "Custom Reports", price: "4000.00", included: false },
  api_access: { name: "API Access", price: "6000.00", included: false },
  priority_support: { name: "Priority Support", price: "3500.00", included: false },
  dedicated_account_manager: { name: "Dedicated Account Manager", price: "8000.00", included: false },
} as const;

// Feature pricing for group plans (3x standalone)
export const GROUP_FEATURE_PRICING = {
  advanced_analytics: { name: "Advanced Analytics", price: "15000.00", included: false },
  mobile_money: { name: "Mobile Money Integration", price: "9000.00", included: false },
  sms_notifications: { name: "SMS Notifications", price: "6000.00", included: false },
  whatsapp_integration: { name: "WhatsApp Integration", price: "7500.00", included: false },
  custom_reports: { name: "Custom Reports", price: "12000.00", included: false },
  api_access: { name: "API Access", price: "18000.00", included: false },
  priority_support: { name: "Priority Support", price: "10500.00", included: false },
  dedicated_account_manager: { name: "Dedicated Account Manager", price: "24000.00", included: false },
} as const;

// Capacity parameter pricing for standalone
export const STANDALONE_PRICING = {
  seats: {
    name: "Student Capacity",
    basePrice: "10000.00",
    pricePerUnit: "15.00",
    unit: "students",
    min: 100,
    max: 10000,
    step: 50,
  },
  storage: {
    name: "Storage",
    basePrice: "2000.00",
    pricePerUnit: "500.00",
    unit: "GB",
    min: 10,
    max: 1000,
    step: 10,
  },
} as const;

// Capacity parameter pricing for group plans (3x standalone)
export const GROUP_PRICING = {
  seats: {
    name: "Student Capacity",
    basePrice: "30000.00",
    pricePerUnit: "45.00",
    unit: "students",
    min: 100,
    max: 10000,
    step: 50,
  },
  storage: {
    name: "Storage",
    basePrice: "6000.00",
    pricePerUnit: "1500.00",
    unit: "GB",
    min: 10,
    max: 1000,
    step: 10,
  },
  schools: {
    name: "Number of Schools",
    basePrice: "0.00",
    pricePerUnit: "0.00",
    unit: "schools",
    min: 2,
    max: 100,
    step: 1,
  },
} as const;

// Countries with their currencies
export const COUNTRIES = [
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "RW", name: "Rwanda", currency: "RWF" },
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
] as const;

// School levels from the system
export const SCHOOL_LEVELS = [
  { value: "primary", label: "Primary School" },
  { value: "secondary", label: "Secondary School" },
  { value: "tvet", label: "TVET (Technical & Vocational)" },
  { value: "university", label: "University" },
] as const;

export type PlanType = "standalone" | "group";
export type PlanTier = keyof typeof STANDALONE_BASE_PRICES;

// Institution level multipliers
export const INSTITUTION_LEVEL_MULTIPLIERS = {
  primary: "1.0",
  secondary: "1.2",
  tvet: "1.3",
  university: "1.5",
} as const;

// Pricing validation constants
export const PRICING_VALIDATION = {
  minDiscountPercent: "0", // Minimum 0% discount (no floor)
  maxDiscountPercent: "20", // Maximum 20% discount from individual plans
  minPriceStandalone: "10000.00", // Minimum monthly price for standalone
  minPriceGroup: "30000.00", // Minimum monthly price for group
} as const;
