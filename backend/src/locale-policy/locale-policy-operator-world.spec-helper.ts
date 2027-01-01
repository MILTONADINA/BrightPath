/**
 * The HTTP world with a signed operator roster (a throwaway key) that names
 * two operators for both jurisdiction duties. The roster, its mark and the
 * stored operator grant are read by the real resolver.
 */
import { randomUUID } from 'node:crypto';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import {
  memoryRosterMark,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import {
  JURISDICTION_DRAFT_DUTY,
  JURISDICTION_PUBLISH_DUTY,
} from './locale-policy-control-authority.service';
import { httpWorld } from './locale-policy-http.spec-helper';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';

export const ROSTERED_DUTIES = [
  JURISDICTION_DRAFT_DUTY,
  JURISDICTION_PUBLISH_DUTY,
];

export async function operatorWorld() {
  const ids = [randomUUID(), randomUUID()];
  const hour = 3_600_000;
  const at = (ms: number) => new Date(Date.now() + ms);
  const roster = rosterFixture({
    issuedAt: at(-hour),
    expiresAt: at(24 * hour),
    rawEntries: ids.map((person_id) => ({
      person_id,
      capabilities: ROSTERED_DUTIES,
      effective_from: at(-hour).toISOString(),
      expires_at: at(24 * hour).toISOString(),
      revoked: false,
    })),
  });
  const world = await httpWorld(LocalePolicyLifecycleModule, (b) =>
    b
      .overrideProvider(OPERATOR_ROSTER_SOURCE)
      .useValue(roster)
      .overrideProvider(OPERATOR_ROSTER_MARK)
      .useValue(memoryRosterMark()),
  );
  const [drafter, publisher] = [
    await world.operator(ids[0]),
    await world.operator(ids[1]),
  ];
  return { ...world, drafter, publisher };
}
