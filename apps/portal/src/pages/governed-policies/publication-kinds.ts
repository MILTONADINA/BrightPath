import type { PublicationKind, PublicationRecord } from '@/lib/api/admissions-policy-setup-api';
import { listValue, type FormField, type FormValues } from './IntentForm';

export interface KindDefinition {
  kind: PublicationKind;
  label: string;
  fields: FormField[];
  toValues: (values: FormValues) => Record<string, unknown>;
  ofRecord: (record: PublicationRecord) => Record<string, unknown>;
  describe: (record: PublicationRecord) => string;
}

const deadline: FormField = {
  name: 'deadline_policy_ref',
  label: 'Deadline policy reference',
  maxLength: 120,
};

export const PUBLICATION_KINDS: KindDefinition[] = [
  {
    kind: 'evidence-criteria',
    label: 'Evidence criteria',
    fields: [
      { name: 'purposes', label: 'Allowed evidence purposes, one per line', type: 'lines' },
      deadline,
    ],
    toValues: (v) => ({
      allowed_evidence_purposes: listValue(v.purposes, '\n'),
      deadline_policy_ref: v.deadline_policy_ref,
    }),
    ofRecord: (r) => ({
      allowed_evidence_purposes: r.allowed_evidence_purposes,
      deadline_policy_ref: r.deadline_policy_ref,
    }),
    describe: (r) =>
      `${(r.allowed_evidence_purposes ?? []).join(', ')}. Deadline policy ${r.deadline_policy_ref}`,
  },
  {
    kind: 'offer-terms',
    label: 'Offer terms',
    fields: [{ name: 'terms_version', label: 'Terms version', maxLength: 60 }, deadline],
    toValues: (v) => ({
      terms_version: v.terms_version,
      deadline_policy_ref: v.deadline_policy_ref,
    }),
    ofRecord: (r) => ({
      terms_version: r.terms_version,
      deadline_policy_ref: r.deadline_policy_ref,
    }),
    describe: (r) => `Terms ${r.terms_version}. Deadline policy ${r.deadline_policy_ref}`,
  },
  {
    kind: 'expiry-policy',
    label: 'Expiry policy',
    fields: [deadline],
    toValues: (v) => ({ deadline_policy_ref: v.deadline_policy_ref }),
    ofRecord: (r) => ({ deadline_policy_ref: r.deadline_policy_ref }),
    describe: (r) => `Deadline policy ${r.deadline_policy_ref}`,
  },
  {
    kind: 'capacity',
    label: 'Capacity',
    fields: [{ name: 'capacity', label: 'Places', type: 'number' }],
    toValues: (v) => {
      const [programme_id, period_id] = (v.scope ?? '').split('|');
      return { programme_id, period_id, capacity: Number(v.capacity) };
    },
    ofRecord: (r) => ({
      programme_id: r.programme_id,
      period_id: r.period_id,
      capacity: r.capacity,
    }),
    describe: (r) =>
      `${r.capacity} places for programme ${r.programme_id}, period ${r.period_id}`,
  },
];
