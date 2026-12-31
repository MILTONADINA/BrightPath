import { useState } from 'react';
import { Box, Button } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';
import { LEDGER_CURRENCIES } from '@/lib/api/financial/finance-adjustments/money';
import { InputRefusal } from '@/components/governed/describe-refusal';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { GovernedPager } from '@/components/governed/GovernedPager';
import { formatMinor, toIso, toMinorUnits } from '@/components/governed/values';
import { COST_PATH, EVIDENCE_FIELDS, evidence, latestVersion, loadReceipts, type PolicyReceipt } from './policy-api';
import { ReceiptCard } from './ReceiptCard';

const KEY = ['alumni-policy', 'cost-owner'] as const;
const PURPOSES = ['NEWSLETTER', 'EVENT_REMINDER', 'EMERGENCY', 'FUNDRAISING'].map((v) => ({ value: v, label: v }));
const CHANNELS = ['SMS', 'WHATSAPP'].map((v) => ({ value: v, label: v }));
const CURRENCIES = LEDGER_CURRENCIES.map((v) => ({ value: v, label: v }));

/** What a request or decision is about, as the approver reads it. */
function terms({ values }: PolicyReceipt): string {
  const { amountMinor, currency, budgetReference, expiresAt } = values;
  if (typeof amountMinor !== 'string') return '';
  const expiry = typeof expiresAt === 'string' ? `expires ${new Date(expiresAt).toLocaleString()}` : 'no expiry';
  return `${formatMinor(amountMinor, String(currency))}, budget ${String(budgetReference)}, ${expiry}`;
}

/** Decisions of one purpose and channel form one versioned stream. */
const stream = (rows: PolicyReceipt[], row: PolicyReceipt) =>
  rows.filter((r) => r.operation !== 'COST_REQUEST' && r.values.purpose === row.values.purpose && r.values.channel === row.values.channel);

type Decision = { row: PolicyReceipt; expectedVersion: number; kind: 'approve' | 'revoke' };

export function CostOwnerTab({ mayRequest }: { mayRequest: boolean }) {
  const [requesting, setRequesting] = useState(false);
  const [decision, setDecision] = useState<Decision | null>(null);
  return (
    <Box>
      {mayRequest && <Button variant="contained" sx={{ mb: 2 }} onClick={() => setRequesting(true)}>Request approval</Button>}
      <GovernedPager
        queryKey={KEY}
        load={(cursor) => loadReceipts(COST_PATH, cursor)}
        emptyText="No cost-owner approval has been requested."
        render={(row, loaded) => {
          const decisions = stream(loaded, row);
          const version = latestVersion(decisions);
          const approved = row.operation === 'COST_APPROVE';
          const pending = row.operation === 'COST_REQUEST' && !decisions.some((r) => r.values.requestId === row.id);
          const { purpose, channel } = row.values;
          return (
            <ReceiptCard
              row={row}
              title={`${row.operation.replace('COST_', '').toLowerCase()}: ${String(purpose)} by ${String(channel)}`}
              detail={terms(row)}
              actions={pending ? (
                <Button onClick={() => setDecision({ row, expectedVersion: version, kind: 'approve' })}>Approve</Button>
              ) : approved && row.version === version ? (
                <Button color="error" onClick={() => setDecision({ row, expectedVersion: version, kind: 'revoke' })}>Revoke</Button>
              ) : undefined}
            />
          );
        }}
      />
      {requesting && (
        <FieldsDialog
          title="Request a cost-owner approval" submitLabel="Send request" invalidate={KEY}
          onClose={() => setRequesting(false)}
          fields={[
            { name: 'purpose', label: 'Purpose', type: 'select', options: PURPOSES },
            { name: 'channel', label: 'Channel', type: 'select', options: CHANNELS },
            { name: 'budgetReference', label: 'Budget reference' },
            { name: 'currency', label: 'Currency (ISO 4217)', type: 'select', options: CURRENCIES },
            { name: 'amount', label: 'Amount' },
            { name: 'expiresAt', label: 'Expires', type: 'datetime', optional: true },
            ...EVIDENCE_FIELDS,
          ]}
          onSubmit={(v, intentId) => {
            const amountMinor = toMinorUnits(v.amount, v.currency);
            if (amountMinor === null) {
              return Promise.reject(new InputRefusal('Check the amount',
                `Enter an amount above zero with no more decimal places than ${v.currency} has.`));
            }
            return backendApi.post(COST_PATH, {
              ...evidence(v, intentId), purpose: v.purpose, channel: v.channel,
              budgetReference: v.budgetReference, currency: v.currency, amountMinor,
              expiresAt: toIso(v.expiresAt),
            });
          }}
        />
      )}
      {decision && (
        <FieldsDialog
          title={decision.kind === 'approve' ? 'Approve this request' : 'Revoke this approval'}
          submitLabel={decision.kind === 'approve' ? 'Approve' : 'Revoke'}
          invalidate={KEY} onClose={() => setDecision(null)} fields={EVIDENCE_FIELDS}
          onSubmit={(v, intentId) => {
            const base = { ...evidence(v, intentId), expectedVersion: decision.expectedVersion };
            return decision.kind === 'approve'
              ? backendApi.post(`${COST_PATH}/${decision.row.id}/approve`, base)
              : backendApi.post(`${COST_PATH}/revocations`, {
                ...base, purpose: decision.row.values.purpose, channel: decision.row.values.channel,
              });
          }}
        />
      )}
    </Box>
  );
}
