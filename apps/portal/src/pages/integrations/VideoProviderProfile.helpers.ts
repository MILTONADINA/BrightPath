import type { VideoApprovalInput } from './VideoProviderProfile';

export const INPUT_LABEL: Record<VideoApprovalInput, string> = {
  release_profile: 'Listed in the approved release profile',
  provider: 'Provider',
  account: 'Provider account',
  country: 'Country',
  age: 'Age policy',
  privacy: 'Privacy evidence',
  accessibility: 'Accessibility evidence',
  credential_custody: 'Credential custody',
  webhook_reconciliation: 'Authenticated callbacks and reconciliation',
  outage: 'Outage behaviour',
  residency_retention: 'Data residency and retention',
  cost_owner: 'Cost owner',
  kill_switch: 'Kill switch',
};
