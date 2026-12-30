import { AlumniEventSetupController } from './alumni-event-setup.controller';
import { createAlumniEvent } from './alumni-event-version.helper';
import { publicationVerdict } from '../common/graph-alumni-event-model-policy-helper';
import { routeOf } from './alumni-event-model.us-routes.spec-fixtures';
import {
  CTX,
  INTENT,
  ORG,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';
import type { AlumniEventCreateDto } from './dto/alumni-event-model.dto';

describe('US-46.3 capacity, windows and fees follow versioned policy', () => {
  it('policies are created and versioned under their own capability', () => {
    expect(routeOf(AlumniEventSetupController, 'createPolicy')).toMatchObject({
      path: 'registration-policies',
      capabilities: ['alumni.event.policy.manage'],
    });
    expect(routeOf(AlumniEventSetupController, 'versionPolicy').path).toBe(
      'registration-policies/:id/versions',
    );
  });

  it('a capacity without a policy version, or a payment flag, is refused', async () => {
    const deps = fakeDeps();
    const base = {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'T',
      event_type: 'gala',
      local_start: '2026-12-12T18:00',
    };
    for (const extra of [{ capacity: 10 }, { paid: true }]) {
      const refused = await rejection(
        createAlumniEvent(deps, CTX, {
          ...base,
          ...extra,
        } as unknown as AlumniEventCreateDto),
      );
      expect(refused.code).toBe('ALUMNI.EVENT.FIELD_FORBIDDEN');
    }
    expect(
      publicationVerdict({
        localStart: '2026-12-12T18:00',
        localEnd: '2026-12-12T20:00',
        timezone: 'Africa/Nairobi',
        ruleVersion: '2025b',
        locationValidated: true,
        policyVersionId: null,
        providerSessionRef: null,
      }),
    ).toMatchObject({ ok: false, missing: ['policy_contract'] });
  });
});
