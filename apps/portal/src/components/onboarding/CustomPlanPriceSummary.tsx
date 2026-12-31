import { Alert, Stack, Typography } from '@mui/material';
import type { SignupQuote } from '@/lib/api/self-signup/contract';

export function CustomPlanPriceSummary({ quote }: { quote?: SignupQuote }) {
  if (!quote) return <Alert severity="info">A server price list quote is required.</Alert>;
  return <Stack spacing={1} aria-label="Server price list quote">
    <Typography component="h2" variant="h6">All modules included</Typography>
    <Typography>{quote.currency} {quote.total} per {quote.period}, prepaid</Typography>
    <Typography>{quote.quantity} {quote.basis === 'active' ? 'active' : 'expected'} students in {quote.country}</Typography>
    <Typography>Per student: {quote.currency} {quote.unitPrice}; minimum: {quote.currency} {quote.minimum} per {quote.period}</Typography>
    <Typography>Subtotal: {quote.currency} {quote.subtotal}</Typography>
    {quote.tax === null ? <Alert severity="info">Tax has not been determined. No tax rate is assumed.</Alert> :
      <Typography>Tax: {quote.currency} {quote.tax}</Typography>}
    <Typography>Price version: {quote.priceVersion}; region map: {quote.regionVersion}</Typography>
    <Typography>Trial: {quote.trialDays} days; SMS allowance: {quote.smsAllowance}. Additional SMS is charged at cost.</Typography>
    <Typography>No setup fee. Quote expires: {quote.expiresAt}</Typography>
  </Stack>;
}