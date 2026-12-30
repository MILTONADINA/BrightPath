/**
 * FR-022 (BP-PAYMENT-ALLOCATE-001): the operator chooses the fee from the
 * settlement learner's outstanding invoices instead of typing an id. Each
 * choice shows the invoice number, its outstanding amount and currency as the
 * server stored them; nothing is computed here. An invoice in a different
 * currency from the payment is shown but cannot be chosen (the server would
 * refuse it as a mismatch).
 */
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import { useQuery } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { listLearnerOutstandingInvoices } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import type { LearnerOutstandingInvoice } from './collection-invoices-api';
import { formatCollectionMoney } from './collection-money';
import { CollectionEmpty, CollectionFailureNotice, CollectionLoading } from './CollectionStates';

const outstandingText = (invoice: LearnerOutstandingInvoice): string =>
  invoice.balance === null
    ? 'Outstanding amount unavailable'
    : `Outstanding ${formatCollectionMoney({ amount: invoice.balance, currency: invoice.currency ?? '' })}`;

function optionLabel(invoice: LearnerOutstandingInvoice, paymentCurrency: string): string {
  const mismatch = invoice.currency !== null && invoice.currency !== paymentCurrency;
  return [
    invoice.invoice_number,
    outstandingText(invoice),
    `Due ${invoice.due_date.slice(0, 10)}`,
    ...(mismatch ? [`Different currency from the ${paymentCurrency} payment`] : []),
  ].join(' · ');
}

export function ObligationPicker({
  studentId,
  currency,
  value,
  onChange,
}: {
  studentId: string;
  currency: string;
  value: string;
  onChange: (obligationId: string) => void;
}) {
  const online = useOnlineStatus();
  const invoices = useQuery({
    queryKey: ['finance-collection', 'learner', studentId, 'outstanding-invoices'],
    queryFn: () => listLearnerOutstandingInvoices(studentId),
    enabled: Boolean(studentId),
    retry: false,
  });

  if (invoices.isPending) return <CollectionLoading label="Loading the learner's outstanding fees" rows={2} />;
  if (invoices.isError) {
    return (
      <CollectionFailureNotice
        failure={classifyCollectionError(invoices.error, { mutation: false, online })}
        onRetry={() => void invoices.refetch()}
      />
    );
  }
  if (invoices.data.length === 0) {
    return (
      <CollectionEmpty title="No outstanding fees">
        This learner has no outstanding invoice to apply this payment to.
      </CollectionEmpty>
    );
  }
  return (
    <FormControl component="fieldset" required sx={{ mb: 2 }}>
      <FormLabel component="legend" id="allocation-obligation-label">
        Fee to apply to
      </FormLabel>
      <RadioGroup
        aria-labelledby="allocation-obligation-label"
        name="allocation-obligation"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {invoices.data.map((invoice) => (
          <FormControlLabel
            key={invoice.id}
            value={invoice.id}
            control={<Radio />}
            label={optionLabel(invoice, currency)}
            disabled={invoice.currency !== null && invoice.currency !== currency}
            sx={{ minHeight: 48 }}
          />
        ))}
      </RadioGroup>
    </FormControl>
  );
}
