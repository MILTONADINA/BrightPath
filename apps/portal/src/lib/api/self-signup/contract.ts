import { z } from 'zod';

// Candidate integration port, not a generated or release-admitted wire contract.
// The integration owner binds these projections to the canonical backend API.
const text = z.string().min(1);
const instant = z.iso.datetime({ offset: true });
const amount = z.string().regex(/^\d+(\.\d+)?$/);
export const schoolInputSchema = z.object({
  name: text, country: z.string().regex(/^[A-Z]{2}$/), institutionType: text,
  expectedStudents: z.number().int().nonnegative().safe(),
}).strict();
export type SchoolInput = z.infer<typeof schoolInputSchema>;
const regionName = z.enum(['KENYA', 'AFRICA', 'WORLD']);
const minorUnits = z.string().regex(/^[0-9]+$/);
const regionPrice = z.object({
  currency: z.enum(['KES', 'USD']), period: z.enum(['term', 'month']),
  unit_minor: minorUnits, minimum_minor: minorUnits,
}).strict();
export const signupPriceSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('unpublished') }).strict(),
  z.object({ status: z.literal('unreadable') }).strict(),
  z.object({
    status: z.literal('published'), trial_days: z.number().int().positive(),
    price_list_version_id: text, region_map_version_id: text,
    countries: z.record(z.string(), regionName),
    regions: z.partialRecord(regionName, regionPrice),
  }).strict(),
]);
export type SignupPrice = z.infer<typeof signupPriceSchema>;
export const progressSchema = z.object({
  stage: z.enum(['register', 'confirm_email', 'school_details', 'opening', 'open']),
  school: schoolInputSchema.optional(),
  price: signupPriceSchema.optional(),
}).strict();
export type SignupProgress = z.infer<typeof progressSchema>;
export const quoteSchema = z.object({
  quoteId: text, priceVersion: text, regionVersion: text, country: z.string().regex(/^[A-Z]{2}$/),
  quantity: z.number().int().nonnegative().safe(), basis: z.enum(['expected', 'active']),
  currency: z.string().regex(/^[A-Z]{3}$/), unitPrice: amount, minimum: amount,
  subtotal: amount, tax: amount.nullable(), total: amount,
  period: z.enum(['term', 'month']), serverNow: instant, expiresAt: instant,
  trialDays: z.number().int().positive(), smsAllowance: z.number().int().nonnegative(),
}).strict().refine((quote) => Date.parse(quote.expiresAt) > Date.parse(quote.serverNow), 'Quote expired');
export type SignupQuote = z.infer<typeof quoteSchema>;
export function quoteLifetime(quote: SignupQuote | null): number {
  return quote ? Date.parse(quote.expiresAt) - Date.parse(quote.serverNow) : Infinity;
}
export const standingSchema = z.object({
  state: z.enum(['trial', 'paid', 'grace', 'read_only', 'restricted']),
  serverNow: instant, validUntil: instant, trialEndsAt: instant.nullable(),
  daysLeft: z.number().int().nonnegative().nullable(),
  reminderDays: z.union([z.literal(7), z.literal(3), z.literal(1)]).nullable(),
  paidPeriodStartsAt: instant.nullable(), quote: quoteSchema.nullable(),
  canPay: z.boolean(), canExport: z.boolean(),
}).strict().superRefine((value, ctx) => {
  const now = Date.parse(value.serverNow);
  const end = value.trialEndsAt ? Date.parse(value.trialEndsAt) : null;
  if (Date.parse(value.validUntil) <= now || (value.state === 'trial' &&
    (end === null || end <= now || value.daysLeft === null || value.daysLeft < 1))) {
    ctx.addIssue({ code: 'custom', message: 'Invalid standing window' });
  }
  if (value.reminderDays !== null && (value.state !== 'trial' || value.reminderDays !== value.daysLeft)) {
    ctx.addIssue({ code: 'custom', message: 'Invalid reminder' });
  }
  if (value.quote && (value.quote.basis !== 'active' || Date.parse(value.quote.expiresAt) <= now)) {
    ctx.addIssue({ code: 'custom', message: 'Standing requires an active-student quote' });
  }
});
export type SchoolStanding = z.infer<typeof standingSchema>;
export const paymentSchema = z.object({ status: z.enum(['pending', 'indeterminate', 'verified']) }).strict();

export interface SelfSignupPort {
  resume(): Promise<SignupProgress>;
  register(input: { email: string; password: string }, intent: string): Promise<SignupProgress>;
  confirm(input: { code: string }, intent: string): Promise<SignupProgress>;
  createSchool(input: SchoolInput, intent: string): Promise<SignupProgress>;
  quote(input: { country: string; expectedStudents: number }): Promise<SignupQuote | null>;
  standing(): Promise<SchoolStanding>;
  pay(input: { quoteId: string; priceVersion: string }, intent: string): Promise<z.infer<typeof paymentSchema>>;
  requestExport(intent: string): Promise<{ status: 'requested' }>;
}

// Local presentation lifetime only; never grants write authority or computes trial length.
export function standingLifetime(value: SchoolStanding): number {
  const deadlines = [Date.parse(value.validUntil)];
  if (value.state === 'trial' && value.trialEndsAt) deadlines.push(Date.parse(value.trialEndsAt));
  if (value.quote) deadlines.push(Date.parse(value.quote.expiresAt));
  return Math.max(0, Math.min(...deadlines) - Date.parse(value.serverNow));
}
