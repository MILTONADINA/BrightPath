import {
  fixture,
  actor,
  NOW,
  capability,
  destination,
  transfer,
} from './lms-governance.spec-helper';
import type { GovernanceFamily } from './lms-governance.contract';

const families: GovernanceFamily[] = [
  'lms_capability_profile',
  'lms_external_resource_registry',
  'lms_transfer_limits',
];
it.each(families)(
  'refuses non-contract evidence payload at the root for %s',
  async (family) => {
    const f = fixture(family);
    f.source.values = { entries: [], private_payload: 'not-a-policy-value' };
    await expect(
      f.service.publish(actor, f.command, NOW),
    ).rejects.toMatchObject({
      response: { code: 'GOVERNANCE_VALUES_INVALID' },
    });
  },
);
it.each(families)(
  'refuses non-contract evidence payload inside an entry for %s',
  async (family) => {
    const f = fixture(family);
    const entry =
      family === 'lms_capability_profile'
        ? capability
        : family === 'lms_external_resource_registry'
          ? destination
          : transfer;
    f.source.values = {
      entries: [{ ...entry, private_payload: 'not-a-policy-value' }],
    };
    await expect(
      f.service.publish(actor, f.command, NOW),
    ).rejects.toMatchObject({
      response: { code: 'GOVERNANCE_VALUES_INVALID' },
    });
  },
);
it.each(families)(
  'withdrawal cannot retain entries as active policy for %s',
  async (family) => {
    const f = fixture(family);
    f.source.state = 'withdrawn';
    f.source.values = { entries: [] };
    await expect(
      f.service.publish(actor, f.command, NOW),
    ).rejects.toMatchObject({
      response: { code: 'GOVERNANCE_VALUES_INVALID' },
    });
  },
);
