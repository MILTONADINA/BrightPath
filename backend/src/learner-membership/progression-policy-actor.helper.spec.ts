import { randomUUID } from 'node:crypto';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { isProvenNoEffect } from '../common/errors/proven-no-effect-conflict.exception';
import { policyActor } from './progression-policy-actor.helper';
import {
  policySnapshotFor,
  type PolicyPerson,
} from './testing/progression-policy-world';

/** Who may act at all, before any grant is read (J165). */
const person: PolicyPerson = {
  id: randomUUID(),
  tenantId: randomUUID(),
  schoolId: randomUUID(),
};
const own = () => policySnapshotFor(person);

function requestOf(
  snapshot: RequestAuthorizationSnapshot | null,
  session: Record<string, string> = {},
) {
  const request = {
    user: {
      sub: person.id,
      userId: person.id,
      tenant_id: person.tenantId,
      ...session,
    },
  };
  if (snapshot) attachSnapshot(request, snapshot);
  return request;
}

function refusalOf(request: ReturnType<typeof requestOf>): unknown {
  try {
    policyActor(request);
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('the acting person of a progression policy request', () => {
  it('is the session person in the school the server resolved', () => {
    expect(policyActor(requestOf(own()))).toEqual({
      tenantId: person.tenantId,
      organizationId: person.schoolId,
      actorId: person.id,
    });
  });

  it.each([
    [
      'a support actor behind the session',
      () => requestOf(own(), { actorSub: randomUUID() }),
    ],
    [
      'an impersonation session',
      () => requestOf(own(), { impersonationSessionId: randomUUID() }),
    ],
    ['no authorization snapshot', () => requestOf(null)],
    [
      'a snapshot of another person',
      () => requestOf({ ...own(), subjectId: randomUUID() }),
    ],
    [
      'a snapshot of another tenant',
      () => requestOf({ ...own(), principalTenantId: randomUUID() }),
    ],
    ['no resolved school', () => requestOf({ ...own(), leafSchoolId: null })],
  ])('is refused with %s, releasing the key', (_label, request) => {
    const error = refusalOf(request());
    expect(error).toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(isProvenNoEffect(error)).toBe(true);
  });
});
