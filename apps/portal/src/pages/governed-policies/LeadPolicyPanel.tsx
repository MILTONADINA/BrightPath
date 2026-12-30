import { Card, CardContent, Stack, Typography } from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import {
  draftLeadPolicy,
  endLeadPolicy,
  fetchLeadPolicies,
  fetchLeadPolicyDrafts,
  publishLeadPolicy,
  type LeadPolicyValues,
} from '@/lib/api/admissions-lead-policy-api';
import { listValue, type FormField } from './form-values';
import { IntentForm } from './IntentForm';
import { PagedSection } from './PagedSection';
import { usePagedList } from './usePagedList';

const DRAFT_FIELDS: FormField[] = [
  { name: 'purpose', label: 'Purpose', maxLength: 80 },
  {
    name: 'channels',
    label: 'Allowed channels',
    type: 'multiselect',
    options: ['EMAIL', 'PHONE', 'SMS', 'WHATSAPP'].map((c) => ({ value: c, label: c })),
  },
  { name: 'notice_version', label: 'Notice version', maxLength: 60 },
  { name: 'lawful_basis_ref', label: 'Lawful basis reference', maxLength: 120 },
  { name: 'retention_days', label: 'Retention in days', type: 'number' },
  { name: 'max_pending_leads', label: 'Most pending enquiries', type: 'number' },
];

const describe = (p: LeadPolicyValues) =>
  `${p.purpose}. Channels ${p.allowed_channels.join(', ')}. Notice ${p.notice_version}. ` +
  `Basis ${p.lawful_basis_ref}. Kept ${p.retention_days} days. ` +
  `At most ${p.max_pending_leads} pending.`;

/** Draft by one named person, publish and end by another (J121). */
export function LeadPolicyPanel({ school }: { school: string }) {
  const drafts = usePagedList((after) => fetchLeadPolicyDrafts(school, after), [school, 'drafts']);
  const policies = usePagedList((after) => fetchLeadPolicies(school, after), [school, 'policies']);
  const reload = () => {
    drafts.reload();
    policies.reload();
  };
  return (
    <Stack spacing={2}>
      <IntentForm
        fields={DRAFT_FIELDS}
        submitLabel="Save draft"
        onDone={reload}
        send={(intent_id, v) =>
          draftLeadPolicy({
            organization_id: school,
            intent_id,
            purpose: v.purpose,
            allowed_channels: listValue(v.channels),
            notice_version: v.notice_version,
            lawful_basis_ref: v.lawful_basis_ref,
            retention_days: Number(v.retention_days),
            max_pending_leads: Number(v.max_pending_leads),
          })
        }
      />
      <PagedSection
        title="Drafts"
        list={drafts}
        empty="There are no drafts."
        renderRow={(draft) => (
          <Card key={draft.id} variant="outlined">
            <CardContent>
              <Typography sx={{ mb: 1 }}>{describe(draft)}</Typography>
              <IntentForm
                submitLabel="Publish"
                onDone={reload}
                send={(intent_id) => publishLeadPolicy(school, draft.id, intent_id)}
              />
            </CardContent>
          </Card>
        )}
      />
      <PagedSection
        title="Published versions"
        list={policies}
        empty="Nothing has been published."
        renderRow={(policy) => (
          <Card key={policy.id} variant="outlined">
            <CardContent>
              <Stack direction="row" spacing={1}>
                {policy.ended ? (
                  <BlockIcon aria-hidden="true" />
                ) : (
                  <CheckCircleIcon aria-hidden="true" />
                )}
                <Typography>
                  Version {policy.version}: {policy.ended ? 'Ended' : 'Not ended'}
                </Typography>
              </Stack>
              <Typography sx={{ mb: 1 }}>{describe(policy)}</Typography>
              {!policy.ended && (
                <IntentForm
                  fields={[{ name: 'reason', label: 'Reason for ending', maxLength: 500 }]}
                  submitLabel="End this version"
                  onDone={reload}
                  send={(intent_id, v) => endLeadPolicy(school, policy.id, intent_id, v.reason)}
                />
              )}
            </CardContent>
          </Card>
        )}
      />
    </Stack>
  );
}
